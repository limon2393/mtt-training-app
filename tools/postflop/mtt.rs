// MTT spot solver driver: solves a flop (or turn/river) spot and dumps the strategies at
// IP's first decision (after OOP checks) and OOP's response to each IP bet.
// args: oop_range ip_range board pot stack ip_flop_bets oop_raises out_path [target_pct]
use postflop_solver::*;
use std::io::Write;

fn dump_node(game: &mut PostFlopGame, f: &mut String) {
    game.cache_normalized_weights();
    let p = game.current_player();
    let acts = game.available_actions();
    let strat = game.strategy();
    let w = game.normalized_weights(p);
    let cards = holes_to_strings(game.private_cards(p)).unwrap();
    let ev = game.expected_values_detail(p);
    f.push_str(&format!("{{\"player\":{},\"actions\":[{}],\"hands\":[{}],\"w\":[{}],\"ev\":[{}],\"s\":[{}]}}",
        p,
        acts.iter().map(|a| format!("\"{:?}\"", a)).collect::<Vec<_>>().join(","),
        cards.iter().map(|c| format!("\"{}\"", c)).collect::<Vec<_>>().join(","),
        w.iter().map(|x| format!("{:.4}", x)).collect::<Vec<_>>().join(","),
        ev.iter().map(|x| format!("{:.2}", x)).collect::<Vec<_>>().join(","),
        strat.iter().map(|x| format!("{:.3}", x)).collect::<Vec<_>>().join(",")));
}

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let (oop, ip, board, pot, stack, ipbets, oopraise, out) = (&a[1], &a[2], &a[3], a[4].parse::<i32>().unwrap(), a[5].parse::<i32>().unwrap(), &a[6], &a[7], &a[8]);
    let target: f32 = if a.len() > 9 { a[9].parse().unwrap() } else { 0.01 };
    let b = board.as_str();
    let flop = flop_from_str(&b[0..6]).unwrap();
    let turn = if b.len() >= 8 { card_from_str(&b[6..8]).unwrap() } else { NOT_DEALT };
    let river = if b.len() >= 10 { card_from_str(&b[8..10]).unwrap() } else { NOT_DEALT };
    let state = if river != NOT_DEALT { BoardState::River } else if turn != NOT_DEALT { BoardState::Turn } else { BoardState::Flop };
    let card_config = CardConfig { range: [oop.parse().unwrap(), ip.parse().unwrap()], flop, turn, river };
    let oop_flop = BetSizeOptions::try_from(("", oopraise.as_str())).unwrap();
    let ip_flop = BetSizeOptions::try_from((ipbets.as_str(), "3x")).unwrap();
    let turn_s = BetSizeOptions::try_from(("66%", "3x")).unwrap();
    let river_s = BetSizeOptions::try_from(("75%", "3x")).unwrap();
    let (fo, fi) = match state { BoardState::Flop => (oop_flop.clone(), ip_flop.clone()), _ => (oop_flop.clone(), ip_flop.clone()) };
    let tree_config = TreeConfig {
        initial_state: state, starting_pot: pot, effective_stack: stack, rake_rate: 0.0, rake_cap: 0.0,
        flop_bet_sizes: [fo, fi],
        turn_bet_sizes: if state == BoardState::Turn { [oop_flop.clone(), ip_flop.clone()] } else { [turn_s.clone(), turn_s.clone()] },
        river_bet_sizes: if state == BoardState::River { [oop_flop.clone(), ip_flop.clone()] } else { [river_s.clone(), river_s] },
        turn_donk_sizes: None, river_donk_sizes: None,
        add_allin_threshold: 1.5, force_allin_threshold: 0.15, merging_threshold: 0.1,
    };
    let tree = ActionTree::new(tree_config).unwrap();
    let mut game = PostFlopGame::with_config(card_config, tree).unwrap();
    game.allocate_memory(true);
    let t0 = std::time::Instant::now();
    let expl = solve(&mut game, 400, pot as f32 * target, false);
    let mut f = String::new();
    f.push_str(&format!("{{\"board\":\"{}\",\"pot\":{},\"stack\":{},\"expl\":{:.4},\"secs\":{:.1},", board, pot, stack, expl / pot as f32, t0.elapsed().as_secs_f32()));
    game.back_to_root();
    // OOP root (should be check only)
    game.play(0);
    f.push_str("\"ip\":"); dump_node(&mut game, &mut f);
    let acts = game.available_actions();
    f.push_str(",\"vs\":{");
    let mut first = true;
    for (k, act) in acts.iter().enumerate() {
        if let Action::Bet(_) | Action::AllIn(_) = act {
            game.back_to_root(); game.play(0); game.play(k);
            if !first { f.push(','); } first = false;
            f.push_str(&format!("\"{:?}\":", act)); dump_node(&mut game, &mut f);
        }
    }
    f.push_str("}");
    // deeper streets: re-solve each turn as its own subgame from the flop solution's reach
    // (rarely reached nodes converge poorly inside the big tree), line: flop small bet, call
    game.back_to_root(); game.play(0);
    let small = game.available_actions().iter().position(|a| matches!(a, Action::Bet(_)));
    let b1 = match small.map(|k| game.available_actions()[k]) { Some(Action::Bet(x)) => x, _ => 0 };
    f.push_str(",\"turns\":[");
    if let Some(sk) = small {
        let mut nturn = 0;
        let mut seed: u64 = board.bytes().fold(1469598103934665603u64, |h, b| (h ^ b as u64).wrapping_mul(1099511628211));
        let mut tried = 0;
        while nturn < 3 && tried < 80 {
            tried += 1;
            seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
            let card = ((seed >> 33) % 52) as u8;
            game.back_to_root(); game.play(0); game.play(sk);
            let ca = game.available_actions().iter().position(|a| matches!(a, Action::Call)).unwrap();
            game.play(ca);
            if !game.is_chance_node() || game.possible_cards() & (1u64 << card) == 0 { continue; }
            game.play(card as usize);
            game.cache_normalized_weights();
            let mut ranges = [Range::new(), Range::new()];
            for p in 0..2 {
                let cards = game.private_cards(p).to_vec(); let w = game.normalized_weights(p).to_vec();
                let mx = w.iter().cloned().fold(0f32, f32::max).max(1e-9);
                for (i, &(c1, c2)) in cards.iter().enumerate() { if w[i] > 0.0 { ranges[p].set_weight_by_cards(c1, c2, (w[i] / mx).min(1.0)); } }
            }
            let tpot = pot + 2 * b1; let tstack = stack - b1;
            let cc = CardConfig { range: ranges, flop, turn: card, river: NOT_DEALT };
            let ts = BetSizeOptions::try_from(("66%", "3x")).unwrap();
            let rs = BetSizeOptions::try_from(("75%", "3x")).unwrap();
            let tc = TreeConfig { initial_state: BoardState::Turn, starting_pot: tpot, effective_stack: tstack, rake_rate: 0.0, rake_cap: 0.0,
                flop_bet_sizes: [ts.clone(), ts.clone()], turn_bet_sizes: [ts.clone(), ts.clone()], river_bet_sizes: [rs.clone(), rs],
                turn_donk_sizes: None, river_donk_sizes: None, add_allin_threshold: 1.5, force_allin_threshold: 0.15, merging_threshold: 0.1 };
            let mut g2 = PostFlopGame::with_config(cc, ActionTree::new(tc).unwrap()).unwrap();
            g2.allocate_memory(false);
            let e2 = solve(&mut g2, 600, tpot as f32 * 0.004, false);
            g2.back_to_root(); g2.play(0); // OOP checks the turn
            if nturn > 0 { f.push(','); }
            nturn += 1;
            f.push_str(&format!("{{\"card\":\"{}\",\"expl\":{:.4},\"barrel\":", card_to_string(card).unwrap(), e2 / tpot as f32));
            dump_node(&mut g2, &mut f);
            if let Some(tb) = g2.available_actions().iter().position(|a| matches!(a, Action::Bet(_))) {
                g2.play(tb);
                if let Some(c2) = g2.available_actions().iter().position(|a| matches!(a, Action::Call)) {
                    g2.play(c2);
                    if g2.is_chance_node() {
                        let pc = g2.possible_cards(); let mut rc = 0u8;
                        for k in 0..52u8 { let kk = ((card as u32 + 7 * (k as u32 + 1)) % 52) as u8; if pc & (1u64 << kk) != 0 { rc = kk; break; } }
                        g2.play(rc as usize); g2.play(0);
                        if let Some(rb) = g2.available_actions().iter().position(|a| matches!(a, Action::Bet(_))) {
                            g2.play(rb);
                            f.push_str(&format!(",\"river\":\"{}\",\"rcall\":", card_to_string(rc).unwrap()));
                            dump_node(&mut g2, &mut f);
                        }
                    }
                }
            }
            f.push('}');
        }
    }
    f.push_str("]}");
    std::fs::File::create(out).unwrap().write_all(f.as_bytes()).unwrap();
    println!("done {} expl {:.2}% in {:.1}s", board, 100.0 * expl / pot as f32, t0.elapsed().as_secs_f32());
}
