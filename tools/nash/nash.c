/* Push/fold equilibrium for an 8-max table with BB ante (SB 0.5, BB 1, ante 1).
   First-in jams from each position, callers in order (first caller only; the rest fold).
   Fictitious play to a fixed point. Payoffs: chip EV, or ICM ($EV, Malmuth-Harville).
   Usage: nash <mode:chip|ft|bub> <stack>  -> JSON on stdout */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include "eqdata.h"
#define H 169
#define NP 8
static double eqm[H][H], cmb[H];
static const char* POS[NP]={"UTG","UTG1","UTG2","HJ","CO","BU","SB","BB"};
static double posted[NP]={0,0,0,0,0,0,0.5,1}; /* live blind; BB also pays 1 ante (dead) */
static int mode; /* 0 chip 1 ft 2 bub */
static double S;
/* ICM */
static int NPL; static double pay[12]; static double stk[12];
static double memo[1<<12][12]; static char done_[1<<12];
static void icm_rec(int mask){ /* mask = players already finished above (taken places) */
  if(done_[mask]) return; done_[mask]=1;
  int place=__builtin_popcount(mask); double tot=0;
  for(int i=0;i<NPL;i++) if(!(mask&(1<<i))) tot+=stk[i];
  for(int i=0;i<NPL;i++) memo[mask][i]=0;
  if(place>=NPL||tot<=0) return;
  for(int i=0;i<NPL;i++){ if(mask&(1<<i)) continue; if(stk[i]<=0) continue;
    double p=stk[i]/tot; int m2=mask|(1<<i); icm_rec(m2);
    memo[mask][i]+=p*(place<12?pay[place]:0);
    for(int k=0;k<NPL;k++) if(!(m2&(1<<k))) memo[mask][k]+=p*memo[m2][k]; }
}
static double icm(const double* s, int who){
  int busted=0; for(int i=0;i<NPL;i++){ stk[i]=s[i]; }
  memset(done_,0,sizeof(done_)); icm_rec(0);
  (void)busted; return memo[0][who];
}
/* value of a final stack vector for player who (table seats 0..7, others 8..NPL-1) */
static double others_n; static double OTH;
static double val(const double* table, int who){
  if(mode==0) return table[who];
  double s[12]; for(int i=0;i<NP;i++) s[i]=table[i]; for(int i=NP;i<NPL;i++) s[i]=OTH;
  return icm(s, who);
}
static double jam[NP][H], jamAvg[NP][H], cal[NP][NP][H], calAvg[NP][NP][H];
static double share(const double* r){ double c=0; for(int h=0;h<H;h++) c+=cmb[h]*r[h]; return c/1326.0; }
static double eqVs(int h, const double* r){ double n=0,d=0; for(int k=0;k<H;k++){ double w=cmb[k]*r[k]; n+=w*eqm[h][k]; d+=w; } return d>0?n/d:0.5; }
/* outcomes for jammer i, caller j (or none) */
static void base(double* t){ for(int k=0;k<NP;k++) t[k]=S; t[6]-=0.5; t[7]-=2; }
static double out_fold_j(int i, int who){ double t[NP]; base(t); /* jammer folds: BB wins blinds */
  (void)i; t[7]+=2.5; /* pot 0.5+1+1 */ return val(t,who); }
static double out_steal(int i, int who){ double t[NP]; base(t); t[i]-=0; if(i==6) {} t[i]+= (i==6?0.5:0); t[i]+=2.5; if(i==6) t[i]-=0.5; return val(t,who); }
static double out_show(int i, int j, int iwins, int who){ double t[NP]; base(t);
  /* both all-in for S (their full stacks); BB's ante is dead so BB has S-1 behind */
  double ci = (i==6? S : S), cj = (j==7? S-1 : S);
  double E = ci<cj?ci:cj;
  /* restore blinds into contributions: t already minus blinds; set to stack minus total put */
  double put_i=E, put_j=E;
  t[i]=S-put_i; t[j]=(j==7?S-1:S)-put_j;
  if(i!=6 && j!=6) t[6]=S-0.5; if(i!=7 && j!=7) t[7]=S-2;
  double pot=put_i+put_j + 1 /*ante*/ + (i!=6&&j!=6?0.5:0) + (i!=7&&j!=7?1:0);
  if(iwins) t[i]+=pot; else t[j]+=pot;
  return val(t,who);
}
int main(int argc,char**argv){
  mode = !strcmp(argv[1],"chip")?0: !strcmp(argv[1],"ft")?1:2; S=atof(argv[2]);
  int iters = argc>3? atoi(argv[3]) : 600;
  for(int a=0;a<H;a++) for(int b=0;b<H;b++) eqm[a][b]=EQ[a*H+b]/65536.0;
  for(int h=0;h<H;h++){ int l=strlen(CLS[h]); cmb[h]= l==2?6: CLS[h][2]=='s'?4:12; }
  if(mode==1){ NPL=8; double p[8]={25,17.5,12.5,9.5,7.5,6,5,4}; memcpy(pay,p,sizeof p); }
  if(mode==2){ NPL=10; double p[9]={6,3.5,2.4,1.8,1.5,1.3,1.15,1.05,1}; memset(pay,0,sizeof pay); memcpy(pay,p,sizeof p); OTH=S; }
  /* precompute outcome values: they don't depend on hands */
  static double vFold[NP][NP], vSteal[NP][NP], vWin[NP][NP][NP], vLose[NP][NP][NP];
  for(int i=0;i<7;i++) for(int w=0;w<NP;w++){ vFold[i][w]=out_fold_j(i,w); vSteal[i][w]=out_steal(i,w);
    for(int j=i+1;j<NP;j++){ vWin[i][j][w]=out_show(i,j,1,w); vLose[i][j][w]=out_show(i,j,0,w);} }
  for(int i=0;i<NP;i++) for(int h=0;h<H;h++){ jam[i][h]=0.3; jamAvg[i][h]=0.3; for(int j=0;j<NP;j++){ cal[i][j][h]=0.2; calAvg[i][j][h]=0.2; } }
  for(int it=1; it<=iters; it++){
    /* callers best-respond to average jam ranges */
    for(int i=0;i<7;i++) for(int j=i+1;j<NP;j++) for(int h=0;h<H;h++){
      double e=eqVs(h, jamAvg[i]);
      double evC = e*vLose[i][j][j] + (1-e)*vWin[i][j][j]; /* vLose[i][j] = jammer loses = caller wins */
      double evF = vSteal[i][j];
      cal[i][j][h] = evC > evF ? 1 : 0; }
    /* jammers best-respond to average call ranges */
    for(int i=0;i<7;i++) for(int h=0;h<H;h++){
      double pNo=1, ev=0;
      for(int j=i+1;j<NP;j++){ double c=share(calAvg[i][j]); double p=pNo*c; if(p>1e-9){ double e=eqVs(h, calAvg[i][j]); ev+=p*(e*vWin[i][j][i]+(1-e)*vLose[i][j][i]); } pNo*=1-c; }
      ev+=pNo*vSteal[i][i];
      jam[i][h] = ev > vFold[i][i] ? 1 : 0; }
    double a=1.0/(it+1);
    for(int i=0;i<7;i++) for(int h=0;h<H;h++){ jamAvg[i][h]+= a*(jam[i][h]-jamAvg[i][h]); for(int j=i+1;j<NP;j++) calAvg[i][j][h]+=a*(cal[i][j][h]-calAvg[i][j][h]); }
  }
  printf("{\"mode\":\"%s\",\"stack\":%g,\"jam\":{",argv[1],S);
  for(int i=0;i<7;i++){ printf("%s\"%s\":{\"pct\":%.2f,\"h\":[",i?",":"",POS[i],share(jamAvg[i])*100); for(int h=0;h<H;h++) printf("%s%.2f",h?",":"",jamAvg[i][h]); printf("]}"); }
  printf("},\"call\":{");
  int first=1; for(int i=0;i<7;i++) for(int j=i+1;j<NP;j++){ printf("%s\"%s>%s\":{\"pct\":%.2f,\"h\":[",first?"":",",POS[j],POS[i],share(calAvg[i][j])*100); first=0; for(int h=0;h<H;h++) printf("%s%.2f",h?",":"",calAvg[i][j][h]); printf("]}"); }
  printf("}}\n"); return 0;
}
