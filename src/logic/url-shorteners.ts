import { readTextBounded } from './bounded-fetch'
import { asciiHost, matchesDomainSet } from './domain-set'
import { parseShortenerDomains, STORAGE_KEY_REMOTE_SHORTENERS } from './shortener-lists'
import { classifyHost } from './visit-stats'

// Built-in list of known URL shortener domains (one per line, raw text)
// Source: https://github.com/PeterDaveHello/url-shorteners (active + inactive, merged)
const BUILTIN_RAW_LIST = `
02faq.com
0987.win
0a.fit
0a.sk
0.gp
0rz.tw
0t.cn
0vu.cn
101.gg
126.am
12ne.ws
17mimei.club
1click.at
1drv.ms
1ea.ir
1kh.de
1link.in
1o2.ir
1shop.io
1tk.us
1u.fi
1un.fr
1url.com
1url.cz
1wb2.net
2ad.in
2big.at
2bio.link
2doc.net
2fear.com
2.gp
2.ht
2jump.info
2kgam.es
2link.cc
2long.cc
2.ly
2ni.in
2no.co
2nu.gs
2pl.us
2short.net
2su.de
2tf.net
2tu.us
2ty.in
2.ua
2u.lc
2u.pw
2wsb.tv
301.li
301.link
307.to
365edu.io
3c5.com
3.cn
3le.ru
3.ly
3o2.co
3ra.be
420.bio
49rs.co
4.gp
4i.ae
4ks.net
4.ly
4qo.cn
4sq.com
4url.cc
4view.me
52.nu
53eig.ht
54872-5471.live
5487-5481.fit
5487-6854.live
54879-54814.live
5du.pl
5em.cz
5.gp
5ly.me
5pl.us
5url.net
5w.fit
5z8.info
69run.fun
6fr.ru
6g6.eu
6.gp
6.ly
6url.com
707.su
71a.xyz
76.gd
77.ai
7fth.cc
7.ly
7news.link
7ny.tv
7oi.de
7vd.cn
88nb.cc
89q.sk
8fig.me
8.ly
8u.cz
92url.com
944.la
985.so
98pro.cc
98.to
9k.gg
9.ly
9mp.com
9nl.com
9qr.de
9splay.store
a0.fr
a.189.cn
a360.co
aa.cx
aad.tw
aarp.info
abbrr.com
abbr.sk
abc11.tv
abc13.co
abc7.la
abc7ne.ws
abc7.ws
abc.li
abcn.ws
ab.co
abcurl.net
abelinc.me
abe.ma
abnb.me
abn.com
abr.ai
abre.ai
accntu.re
accu.ps
acer.co
acer.link
aces.mp
a.co
acortar.link
act.gp
acus.org
ad4.us
ad5.eu
ad7.biz
adaymag.co
adbl.co
adb.ug
adcraft.co
adcrun.ch
adfa.st
adflav.com
adf.ly
adfly.fr
adfoc.us
adjix.com
adlinkcash.com
adlinkfly.in
adli.pw
adlock.in
ad-med.cz
adm.to
adobe.ly
adol.us
adsforfaucets.com
adshort-url.com
adsmoker.com
adv.li
adweek.it
aet.na
a.gg
agrd.io
ah.pe
ai6.net
aje.io
ajn.me
aka.gr
aka.ms
alexa.design
alias.live
alil.in
alleywat.ch
alli.pub
al.ly
alnk.to
alphab.gr
alpha.camp
al.st
alturl.com
amays.im
amba.to
amc.film
amex.co
amp.gs
ampr.gs
amrep.org
amzn.com
amzn.pw
amzn.to
amz.run
ana.ms
anch.co
ancstry.me
andauth.co
a.nf
anonlink.com
anon.to
any.gs
anyimage.io
ao.co.za
aol.it
aon.io
apne.ws
aporasal.net
apple.co
apple.news
app.philz.us
appseer.bid
appsfly.co
aprendeconyahaira.com
aptg.tw
aqva.pl
arah.in
arc.ht
ares.tl
arkinv.st
arseh.at
ashort1a-matik.tk
asics.tv
asin.cc
asm.sa
asq.kr
asso.in
asus.click
at5.us
atharori.net
atmilb.com
atmlb.com
atm.tk
atres.red
at.tumblr.com
atu.ca
at.vibe.com
au.ms
autode.sk
autoget.link
avlne.ws
avlr.co
avoo.net
avydn.co
axios.link
axoni.us
ay.gy
ayt.fr
azc.cc
azon.biz
azqq.com
b00.fr
b23.ru
b23.tv
b2l.me
b2n.ir
b54.in
b65.us
bacn.me
baid.us
baratun.de
baro.lk
bayareane.ws
bbc.in
bbva.info
bca.id
bcene.ws
bcove.video
bcsite.io
bc.vc
bddy.me
bdu.me
beats.is
bee4.biz
benqurl.biz
beth.games
be.vc
bfpne.ws
bg4.me
b-gat.es
bhpho.to
bhst.us
bigcc.cc
bigfi.sh
biggo.tw
biglnk.com
bigly.us
biibly.com
bim.im
binged.it
bitcoinshortener.top
bit.do
bitfly.me
bitj.us
bit.ly
bitly.bz
bitly.com
bitly.is
bitly.lc
bitly.ws
bitly.xyz
biturl.at
bitw.in
bityl.co
bkite.com
bl1.ir
blap.net
blbrd.cm
blck.by
b.link
bl.ink
blizz.ly
bloat.me
bloom.bg
blstg.news
blur.by
bmai.cc
b.mw
bnds.in
bnetwhk.com
bn.gy
boa.la
boile.rs
boi.re
bom.so
bonap.it
bonuskap.xyz
boob.tk
booki.ng
bookstw.link
bose.life
bo.st
boston25.com
bote.me
bougn.at
bp.cool
bpl.kr
br3.li
br4.in
bravo.ly
bre.is
bridge.dev
brief.ly
brk.to
brn.mobi
brook.gs
browser.to
brzu.net
bsa.ly
bslm.me
bst.bz
bstk.me
bsun.md
btc.ms
btm.li
btwrdn.com
budurl.com
buff.ly
buk.me
bull.hn
bung.ie
burnurl.com
buzurl.com
bwnews.pr
by2.io
bytl.fr
bzfd.it
bzh.me
c11.kr
c87.to
cachor.ro
cadill.ac
calyp.co
can.al
canon.us
can.si
capitalfm.co
capital.one
captl1.co
captur.in
careem.me
ca-ri.be
caro.sl
cart.mn
cas.im
casim.ir
casio.link
catchylink.com
cathaybk.tw
cathaysec.tw
cavnesshr.co
cb.com
cbj.co
cbsloc.al
cbsn.ws
cbs.so
cbt.gg
cbug.cc
cc.cc
cdl.booksy.com
cektkp.com
centi.ai
cf2.me
cf6.co
cfl.re
cf.ly
chilp.it
chip.tl
chl.li
chn.ge
chng.it
chn.lk
chts.tw
chzb.gr
cin.ci
cindora.club
circle.ci
cirk.me
cisn.co
citi.asia
cjb.net
cjky.it
ckbe.at
clarobr.co
clc.am
clck.ru
clc.to
cle.clinic
cleg.al
cliccami.info
clickmeter.com
clicky.me
cli.gs
clikk.in
cli.re
cl.ly
clr.tax
clvr.li
clvr.rocks
cmon.co
cmu.is
cmxl.gy
cmy.tw
cn86.org
cna.asia
cnb.cx
cnet.co
cnfl.io
cnn.it
cnnmon.ie
cnvrge.co
cockroa.ch
comca.st
come.ac
commerce-gov.bid
conta.cc
cookcenter.info
coop.uk
cort.as
couic.fr
coupa.ng
cplink.co
cr8.lv
crackm.ag
crdrv.co
credicard.biz
cr.ma
cr.tl
crum.pl
crwd.fr
crwd.in
crwdstr.ke
cs.co
csmo.us
cstu.io
ctbc.tw
ctfl.io
ctvr.us
cudder.it
cultm.ac
cup.org
curl.im
cur.lv
cut.ci
cute2w.in
cuting.me
cut.lu
cut.lv
cut.pe
cut.sk
cutt.eu
cutt.ly
cutt.us
cutu.me
cuturl.com
cvent.me
cvs.co
cyb.ec
cybr.fr
cybr.rocks
d75.eu
daa.pl
da.gd
dai3.net
dai.ly
dailym.ai
dainik-b.in
datayi.cn
davidbombal.wiki
dbny.co
dbricks.co
db.tt
dcps.co
dd.ma
ddp.net
deb.li
decenturl.com
dee.pl
defaultfreeshort.in
deli.bz
dell.to
deloi.tt
dems.me
derpy.me
desert.sn
dfl8.me
dfl.me
dft.ba
dgtl.link
dh6.ink
dhk.gg
dibb.me
digbig.com
digg.com
dinly.co
discord.gg
discreetfunpartner.coach
discvr.co
dis.gd
di.sn
disq.us
dis.tl
dive.pub
djex.co
dkng.co
dkng.me
dk.rog.gg
dky.bz
dld.bz
dl.gl
dlink.me
dlsh.it
dlvr.it
dmdi.pl
dmreg.co
dockr.ly
do.co
doiop.com
dolp.cc
donotlink.it
dopen.us
dopice.sk
dpmd.ai
dpo.st
dpurl.org
drexe.lu
droid.ws
d-sh.io
dssurl.com
dtdg.co
dtsx.io
dub.sh
duff-links.com
dv.gd
dvrv.ai
dwarfurl.com
dw.com
dwz.tax
dxc.to
dy.fi
dyo.gs
dy.si
e37.eu
easyuri.com
ebay.to
eca.sh
econ.st
ecra.se
ed.gr
edin.ac
edu.nl
eepurl.com
efshop.tw
eg3.net
ek.tech
ela.st
e.lilly
ellemag.co
elle.re
ely.re
embt.co
emirat.es
engt.co
enlar.gr
enshom.link
entm.ag
envs.sh
eonli.ne
epochtim.es
ept.ms
eqix.it
era.li
eranmoney.site
escape.to
esl.gg
eslite.me
es.pn
esqr.co
es.rog.gg
esun.co
esyurl.com
etoro.tw
etp.tw
etsy.me
eurl.in
everri.ch
e.vg
eweri.com
ewerl.com
ex9.co
exe.io
exitl.ag
eyk.me
ez.gd
ezstat.ru
ezurl.cc
f1.com
f5yo.com
fa.b
fa.by
fal.cn
fam.ag
fandan.co
fandom.link
fandw.me
faras.link
faturl.com
fave.co
fav.me
fb.me
fbshort.com
fbstw.link
fb.watch
fce.gg
fcpa.cc
fdlr.io
feitopara.vc
fetnet.tw
fevo.me
fff.re
fff.to
fff.wf
ff.im
fhurl.com
fifa.fans
filoops.info
filz.fr
fire.to
firlej.cz
firsturl.de
firsturl.net
fiurl.de
flic.kr
flip.it
flomuz.io
flq.us
fltr.ai
flx.to
fly2.ws
flyurl.net
fmurl.cc
fnb.lc
fn.gg
fnk.es
foe.hn
folu.me
fon.gs
foodtv.com
fooji.info
ford.to
forms.gle
forr.com
found.ee
foxs.pt
fox.tv
frdm.mobi
freak.to
freeurlshortener.net
freze.it
fr.rog.gg
fstrk.cc
ftnt.net
ftt.tw
fumacrom.com
fun.ly
fur.ly
fuzzy.to
fvrr.co
fwd4.me
fwme.eu
fw.to
fxn.ws
fzy.co
g00.me
g02.ir
ga.co
galien.org
gandi.link
garyvee.com
g.asia
gatustox.net
gaw.kr
gbod.org
gbpg.net
gbte.tech
gca.sh
gcc.gl
gclnk.com
g.co
gdanstum.net
gdurl.com
gek.link
gen.cat
genie.co.kr
geni.us
getbitly.pro
getf.ly
geti.in
gfuel.ly
gg.gg
gh.io
ghkp.us
gigaz.in
gi.lt
github.co
git.io
gizmo.do
gjk.id
gl.am
glbe.co
glblctzn.co
glblctzn.me
gldr.co
glmr.co
glmr.uk
glo.bo
glo.li
gma.abc
gmj.tw
go2l.ink
go2.me
go2.pt
go.9nl.com
go.aws
gob.li
go.btwrdn.co
go.cwtv.com
go.dbs.com
godrk.de
go.edh.tw
gofund.me
go.gcash.com
gog.li
go.hny.co
go.id.me
go.intel-academy.com
go.intigriti.com
go.jc.fm
go.lamotte.fr
go-link.ru
golinks.co
go.lu-h.de
go.ly
go.mend.io
gomomento.co
go.nasa.gov
gonext.org
go.nowth.is
goo.by
goo.click
goo.gl
goo.gle
goog.le
goo-gl.me
goo.gs
goolink.cc
goolnk.com
goo.lu
goo.su
go.osu.edu
go.qb.by
go.rebel.pl
go.shell.com
go.shr.lc
go.skilllabs.io
gosm.link
go.sony.tw
got.cr
go.tinder.com
gotrim.me
got.to
gouri.tv
go.usa.gov
go.ustwo.games
go.vic.gov.au
gov.tw
gowat.ch
g.page
gph.to
gq.mn
grb.to
grdt.ai
grem.io
grhb.me
gri.ms
grm.my
grnh.se
g.ro.lt
gr.pn
gtly.ink
gtly.to
gtne.ws
gtnr.it
guiama.is
gu.ma
gurl.es
g-web.in
gweb.li
gyar.eu
gym.sh
haa.su
hadej.co
han.gl
happylive100.com
hashi.co
hashonomy.com
hbaz.co
hbom.ax
hec.su
herff.ly
her.is
hex.io
hex.tw
hf.co
hib.la
hicider.com
hide.my
hideout.cc
hiderefer.com
hide.su
hii.fyi
hi.kktv.to
hill.cm
hi.sat.cool
hishort.link
histori.ca
hi.switchy.io
hit.kg
hjkl.fr
hmt.ai
hnsl.mn
hoblu.es
homes.jp
hoo.gl
hoot.to
hop.im
hop.kz
hops.me
hotredirect.com
hp.care
hpe.to
hrbl.me
href.in
href.li
htgb.co
htl.li
ht.ly
htn.to
httpslink.com
htxt.it
hub.am
hubs.la
hubs.li
hubs.ly
huffp.st
huff.to
hugeurl.com
hulu.tv
huma.na
hurl.me
hurl.ws
hyp.ae
hyperurl.co
hyperx.gg
i-2.co
ibb.co
ibf.tw
ibit.ly
ibm.biz
ibm.co
ibty.co
ic9.in
icanhaz.com
icit.fr
ick.li
icks.ro
icnhz.com
i.coscup.org
i-d.co
idek.net
idshort.xyz
id.tl
iea.li
ifix.gd
ift.tt
iherb.co
ihr.fm
ih.to
ii1.su
iiiii.in
iii.im
iiil.io
iky.fr
ilang.in
ilix.in
illin.is
iln.io
ilnk.io
ilov.us
il.rog.gg
imdb.to
i.mtr.cool
indeedhi.re
ind.pn
indy.st
info.ms
infy.com
inlnk.ru
inreply.to
insd.io
insig.ht
instagr.am
inst.my
intel.ly
interc.pt
intuit.me
invent.ge
inx.lv
ionos.ly
ipgrabber.ru
ipgraber.ru
ipkill.org
iplogger.co
iplogger.com
iplogger.info
iplogger.org
iplogger.ru
iplwin.us
iqiyi.cn
irng.ca
iscool.net
is.gd
ishort.ink
isra.li
isra.liiterasi.net
isw.pub
iterasi.net
itm.im
itsfoss.click
its.gd
itsh.bo
itvty.com
ity.im
ix.sk
iz.sg
j2j.de
ja.cat
ja.ma
jb.gg
jcp.is
jdem.cz
j.gs
jieb.be
jijr.com
jkf.lv
j.mp
jmp2.net
jnfusa.org
joo.gl
jp22.net
jpeg.ly
jp.rog.gg
jsparty.fm
just.as
jz.rs
kask.us
kas.pr
katzr.net
kbank.co
kbit.co
kck.st
kcy.me
keoyl.com
kfd.pl
kf.org
kfrc.co
kg.games
kgs.link
kham.tw
kickme.to
ki.ms
kings.tn
kisa.ch
kissa.be
kkc.tech
kkday.me
kkne.ws
kko.to
kkstre.am
kl.am
klck.me
kli.cx
kl.ik.my
klk.ro
klmf.ly
klou.tt
knw.one
ko.gl
korta.nu
kortlink.dk
kotl.in
k-p.li
kpmg.ch
kp.org
krat.si
kratsi.cz
krazy.la
krod.cz
krunchd.com
ku.ag
kuc.cz
kuku.lu
kurl.ru
kutt.it
kxb.me
ky77.link
l8r.it
l9.fr
l9k.net
labb.in
laco.st
lam.bo
latingram.my
lativ.tw
lat.ms
lbtw.tw
lc.cx
lcut.in
learn.to
lego.build
lemde.fr
letsharu.cc
lft.to
l.gg
libero.it
lick.my
lien2.com
lien.pl
lihi1.cc
lihi1.com
lihi1.me
lihi2.cc
lihi2.com
lihi2.me
lihi3.cc
lihi3.com
lihi3.me
lihi.biz
lihi.cc
lihi.one
lihi.pro
lihipro.com
lihi.tv
lihi.vip
lihivip.com
lih.kg
liip.to
lil.ink
liltext.com
lin0.de
lin.cr
lin.ee
lin.io
link.ac
linkai.in
linkbee.com
linkbun.ch
linkbun.com
linkd.in
linkd.pl
link.gy
linkii.net
link.infini.fr
linkingunitas.com
linkjust.com
l-i-nk.me
linkn.co
linko.page
linkopener.co
linkr.in
links2.me
linkshare.pro
link.sv
linkto.im
link.tubi.tv
linkxshort.com
linkye.net
linky.nu
linkzip.me
link.zip.net
litturl.com
liurl.cn
livebetter.website
livemu.sc
livestre.am
l.linklyhq.com
llk.dk
llo.to
llu.ch
lmg.gg
lmt.co
lmy.de
ln.is
lnk.bz
lnk.co
lnkd.in
lnk.direct
lnkd.ly
lnk.do
lnki.cc
lnk.in
lnki.nl
lnkiy.com
lnkiy.in
lnk.ly
lnks.fr
lnks.it
lnk.sk
lnkurl.com
lnky.fr
lnky.jp
lnnk.in
lnp.sn
ln.run
ln-s.net
lnv.gy
lohud.us
lonerwolf.co
loom.ly
loopt.us
low.es
lp25.fr
l.prageru.com
lprk.co
lru.jp
lsdl.es
lstu.fr
lt27.de
lt.tl
lttr.ai
lt.vc
luand.re
ludia.gg
luminary.link
lurl.cc
lurl.no
lurn.io
lvvk.com
lyksoomu.com
lynxshort.net
lzd.co
m101.org
m1p.fr
m3mi.com
m6z.cn
maac.io
mads.best
mads.guru
mads.surf
mads.to
maga.lu
make.my
ma.my
man.ac.uk
many.at
maper.info
mapfan.to
mash.to
mathmayr.com
max4click.com
mayocl.in
mbapp.io
mbayaq.co
mcaf.ee
mcafee.ly
mcd.to
mcgam.es
mck.co
mcys.co
mdtm.pl
me2.kr
meck.co
meetu.ps
megaurl.it
memurl.com
merky.de
me.sv
metamark.net
mgnet.me
mgstn.ly
mic.fr
michmed.org
migre.me
miltipay.com
minify.link
minifyurl.co
minilien.com
minilink.id
minilink.io
minilink.org
miniurl.com
minu.me
minurl.fr
minyurl.net
mitsha.re
mke.me
mklnd.com
m.me
mm.rog.gg
mmz.li
mney.co
mng.bz
mnge.it
mnot.es
mo.by
mojo.ly
mo.ma
momo.dm
monster.cat
moo.im
moourl.com
moovit.me
more.sh
mork.ro
mou.sr
mpago.info
mpl.pm
mrte.ch
mrx.cl
msft.it
msi.gm
ms.spr.ly
mstr.cd
mstr.cl
m.tb.cn
m.tmi.me
mttr.io
mtw.so
mub.me
multiado.com
multishorturl.com
munbyn.biz
murl.it
murls.xyz
mut.lu
mvmtwatch.co
mwz.la
mybmw.tw
myglamm.in
myloc.me
mylt.tv
my.mtr.cool
mypoya.com
myppt.cc
myrnamooney.pro
mysp.ac
myumi.ch
myurl.in
myurls.ca
myurl.us
myurlz.com
mz.cm
mzl.la
n9.cl
name.ly
nao.usem.xyz
napnnn.co.uk
nasynnn.com
nasynnn.net
nature.ly
nav.cx
naver.me
nbc4dc.com
nbcbay.com
nbcchi.com
nbcct.co
nbcnews.to
nblo.gs
nbx.ch
nbzp.cz
nchcnh.info
ne1.net
necentnnn.com
nedirn.com
nej.md
nep.it
neti.cc
netm.ag
net.ms
news.me
nflx.it
ngrid.com
nharein.com
nhortninks.co.uk
nhrinkify.com
nicou.ch
nie.mn
nig.gr
nightnnn.com
nignig.com
nimnnn.com
njersy.co
njx.me
nkbp.jp
nkf.re
nlickneter.com
nltnnn.com
nmrk.re
nnij.org
nnna.ru
nn.nf
nnn.is
n-n.nn
nnnna.store
nnnnawk.com
no8.cc
nokia.ly
nonat.ch
n.opn.tl
notlong.com
not.my
nov.io
n.pr
nq.st
nracennn.com
nrofile.to
nr.tn
nsfw.in
nsnool.net
nswroads.work
nsynnn.com
ntap.com
ntartnnn.com
ntck.co
ntn.so
ntnx.tw
ntuc.co
nudnnn.com
nuff.ly
nuip-nrt.com
nurkay-short.com
nurkayshort.com
nurnnnn.com
nus.edu
nust.as
nvda.ws
nwarfnnn.com
nwppr.co
nwsdy.li
nxb.tw
nxdr.co
nxnt.link
nxy.in
nycu.to
nydn.us
nyer.cm
nym.ag
nynnn.in
nyp.st
nyr.kr
nyti.ms
oal.lu
obank.tw
oc1.us
oc.cm
ock.cn
ocul.us
oe.cd
ofa.bo
ofcour.se
offerup.co
offf.to
offs.ec
okok.fr
okt.to
oldnvy.me
omf.gd
om.ly
omni.ag
on9news.tv
on.bcg.com
on.bp.com
onelink.to
onepl.us
on.fb.me
onforb.es
on.ft.com
onion.com
on.louisvuitton.com
on.mktw.net
on.natgeo.com
on.nba.com
on.nyc.gov
on.ny.gov
on.nypl.org
onon.in
on.tcs.com
on.wsj.com
onx.la
oow.pw
ooze.us
opr.as
opr.news
optimize.ly
ora.cl
oran.ge
orlo.uk
orz.se
osdb.link
oshko.sh
oua.be
ou.af
ou.gd
ouo.io
ouo.press
ourl.co
ourl.in
ourl.tw
outschooler.me
o.vg
ovh.to
ovy.in
owl.li
ow.ly
owy.mn
oxelt.gl
oxf.am
o-x.fr
oyn.at
p1r.es
p4k.in
p6l.org
pa.ag
packt.link
pag.la
parg.co
parky.tv
p.asia
past.is
patm.sg
pchome.link
pckd.me
pck.tv
pd.am
pdh.co
pdiskshortner.xyz
pdora.co
p.dw.com
pdxint.at
pe.ga
pendek.in
pens.pe
peoplem.ag
pepsi.co
pesc.pw
petrobr.as
pew.org
pewrsr.ch
pg3d.app
pgat.us
pgno1.com
pgrs.in
ph.dog
philips.to
ph.ly
pic.gd
pich.in
picoshort.com
picz.us
piee.pw
ping.fm
pin.it
pin.st
pipr.es
piurl.com
pj.pizza
play.st
pldthome.info
pl.gt
pli.gs
pl.kotl.in
plots.fr
plu.sh
pnsne.ws
pnt.me
pnut.co
pod.fo
poie.ma
pojonews.co
politi.co
popm.ch
poprl.com
pops.ci
posh.mk
po.st
postdispat.ch
posted.at
post.ly
ppfr.it
pp.gg
pplx.ai
ppst.me
ppt.cc
ppt.li
ppurl.io
p.pw
prbly.us
prdct.school
prejit.cz
preml.ge
prf.hn
prgress.co
priv.sh
prn.to
pro.ps
propub.li
pros.is
pr.tn
psce.pw
psee.io
pse.is
pt2.me
ptab.it
ptix.co
ptl.me
ptm.ro
pt.rog.gg
puext.in
puke.it
pulsene.ws
purdue.university
purefla.sh
puri.na
pw2.ro
pwc.to
pxgo.net
pxu.co
py6.ru
py.md
pzdls.co
qbn.ru
q.gs
qik.ly
qlnk.net
qnap.to
qptr.ru
qqc.co
qr.ae
qrco.de
qr.cx
qr.net
qrs.ly
qrtag.fr
qs.sb
qte.me
qt.vc
qu.tc
qux.in
qvc.co
qxp.cz
qxp.sk
r29.co
r-7.co
rb6.co
rb6.me
rb.gy
rbl.ms
rblx.co
rch.lt
rcknr.io
rdbl.co
rdcrss.org
rdcu.be
rde.me
rd.gt
rdre.me
rdz.me
read.bi
readhacker.news
reallytinyurl.com
rebelne.ws
rebrand.ly
reconis.co
redaz.in
redd.it
red.ht
redir.ec
redir.fr
redir.is
redirx.com
redsto.ne
redtag.la
redu.it
referer.us
refer.is
refini.tv
ref.so
ref.trade.re
regmovi.es
reise.lc
reline.cc
rel.ink
relink.asia
relink.fr
rem.ax
renew.ge
replug.link
rethinktw.cc
reurl.cc
reut.rs
rev.cm
revr.ec
rfr.bz
ri.ms
ringcentr.al
riot.com
rip.city
risu.io
ritea.id
riz.cz
riz.gd
rizy.ir
rlu.ru
rly.pt
rnm.me
ro.blox.com
rod.gs
roflc.at
roge.rs
rog.gg
rol.st
rotf.lol
rozhl.as
rpf.io
rptl.io
rpz.io
rrd.me
rrt.me
rsc.li
rsh.md
rt.se
rtvote.com
rubyurl.com
ru.ly
ru.rog.gg
rushgiving.com
rushtix.co
rvbd.ly
rvtv.io
rvwd.co
rwl.io
rww.tw
ryml.me
r.zecz.ec
rzr.to
s04.de
s2r.co
s3vip.tw
s7y.us
s.accupass.com
safelinking.net
safelink.live
safe.mn
saf.li
safl.it
sagyap.tk
sail.to
samcart.me
sameurl.com
sbird.co
sbsne.ws
sbux.co
sbux.jp
sbwr.co
sched.co
sck.io
sc.mp
s.coop
sc.org
scr.bi
scrb.ly
scrnch.me
scuf.co
sdnl.org
sdpbne.ws
sdu.sk
sdut.us
seagate.media
sealed.in
s.ee
seedsta.rs
seeme.at
segue.se
seiu.co
sejr.nl
selnd.com
seolrea.net
seph.me
seq.vc
se.rog.gg
sf3c.tw
sfca.re
sfcne.ws
sforce.co
sfty.io
s.g123.jp
sgq.io
shadyurl.com
shar.as
sharein.com
shar.es
sharetabs.com
shim.net
shink.de
shiny.link
shln.me
sho.pe
shope.ee
shorl.com
short.cc
shorten.asia
shortenedlinks.com
shorten.ee
shortenercrypto.com
shorten.is
shorten.so
shorten.tv
shortenurl.top
shorten.world
shorter.me
shorte.st
shortest.link
shorte.top
shortfd.us
short.gy
short.ie
short.im
shortlink.ba
shortlink.fun
shortlinks.co.uk
shortme.info
short-me.me
shortme.work
shortmy.link
shortna.me
short.nr
short.pk
shortquik.com
short.to
shortulink.ml
shorturl.ae
shorturl.asia
shorturl.at
shorturl.cc
shorturl.club
shorturl.com
shorturl.gg
shoturl.org
shoturl.us
shp.ee
shrd.by
shrinked.xyz
shrinkin.xyz
shrinklink.org
shrinkr.com
shrinkster.com
shrinkurl.in
shrinkurl.us
shrink-your-link.org
shrtb.us
shrtco.de
shrten.com
shrt.in
shrt.ml
shrtm.nu
shrtn.com
shrt.st
sh.st
sht.moe
shutr.bz
shw.me
shy.si
s.id
sie.ag
simp.ly
simurl.com
sina.lt
sincere.ly
sinourl.tw
sinyi.biz
sinyi.in
siriusxm.us
siteco.re
siteo.us
sk.gy
skimmth.is
sk.in.rs
skl.sh
skrat.it
skroc.pl
skr.rs
skr.sk
skyurl.cc
sl.al
slidesha.re
slink.co
small.cat
smallr.net
smallurl.in
smart.link
smarturl.it
smashed.by
smbz.us
s.mj.run
smlk.es
smll.co
smlr.tk
smonty.co
smq.tc
smsb.co
smsng.news
smsng.us
smtvj.com
smu.gs
smurl.name
sn.cf
sndn.link
snd.sc
sn.im
snipie.com
snip.li
snipli.com
snip.link
snip.ly
snipr.com
snipurl.com
sn.rs
sns.mx
snsw.us
snurl.com
sn.vc
snyk.co
so.arte
soc.cr
soch.us
socialcampaign.com
social.ora.cl
socuteurl.com
socx.in
sohu.gg
sokrati.ru
solsn.se
song.ly
soo.gd
sou.nu
sourl.cn
sovrn.co
sp2.ro
spcne.ws
spedr.com
spgrp.sg
spigen.co
split.to
splk.it
spne.ws
spn.sr
spoti.fi
spotify.link
spr.ly
spr.tn
sprtsnt.ca
sptfy.com
sq6.ru
sqex.to
sqrl.it
sqrx.io
squ.re
srnk.us
srs.li
s.sh-topia.com
ssl.gs
ssu.li
ssur.cc
st8.fm
stanford.io
stan.md
starturl.com
starz.tv
sti.to
stmodel.com
st.news
storycor.ps
stspg.io
stts.in
sttu.info
stuf.in
sturly.com
s.ul.com
sumal.ly
s.uniqlo.com
suo.fyi
suo.im
su.pr
supr.cl
supr.link
surl.cn
surl.co.uk
s-url.fr
surl.li
surl.me
sux.cz
svy.mk
swag.run
swa.is
s.wikicharlie.cl
swiy.co
swoo.sh
swtt.cc
swturl.com
swu.me
syb.la
synd.co
sy.pe
sy.to
syw.co
t1p.de
t2m.io
tabsoft.co
ta.co
ta.gd
taiwangov.com
takeme.to
tanks.ly
tapny.su
tatung.site
tau.pe
tbb.tw
tb.cn
tbd.ly
t-bi.link
tbrd.co
tcat.tc
t.cn
t.co
tcp3.com
tcrn.ch
tdjt.cz
tdrive.li
tdy.sg
teensy.co.nf
tek.io
temu.to
ter.li
tgam.ca
tg.pe
tgr.me
tgr.ph
thatis.me
thd.co
thebp.site
thecow.me
thedo.do
thefp.pub
thein.fo
thesa.us
thesne.ws
thetim.es
thght.works
thinfi.com
thinurl.com
thls.co
thn.news
thr.cm
thrdl.es
thrill.to
tibco.cm
tibco.co
tidd.ly
tighturl.com
t.im
tim.com.vc
ti.me
tinfi.com
tini.cc
tin.li
tinu.be
tiny123.com
tinyarro.ws
tiny.cc
tinyden.com
tiny.ee
tiny.ie
tinylink.net
tinylinks.io
tiny.lt
tiny.ms
tiny.one
tiny.pl
tiny.sg
tinytw.it
tinyuri.ca
tinyurl.com
tinyurl.hu
tinyurl.mobi
tinyvid.io
t.iotex.me
tixsu.com
tktwb.tw
tldr.sk
tl.gd
t.libren.ms
tlil.nl
tllg.net
tlnt.at
tlrk.it
t.ly
tmblr.co
t.me
tmi.me
t-mo.co
tmsnrt.rs
tmsurl.com
tm.to
tmz.me
tnij.org
tnne.ws
tnsne.ws
tnvge.co
tnw.to
tny.cz
tny.im
tny.so
to8.cc
toadli.co
togoto.us
tohle.de
toi.in
tokopedia.link
to.ly
tonyr.co
to.pbs.org
topt.al
tota2.com
totc.us
toyota.us
toysr.us
tpal.us
tpc.io
tpm.ly
tpmr.com
tprk.us
tr5.in
traceurl.com
trackurl.link
trade.re
tra.kz
travl.rs
trbna.co
trck.me
tr.ee
t.rend.tw
trgt.ai
trib.al
trib.in
trick.ly
tr.im
trkr.ws
tr.my
troy.hn
trt.sh
trunc.it
trymongodb.com
tsbk.tw
tsta.rs
tsurl.co
t.tl
tt.vg
turo.us
tvote.org
twb.nz
tweak.tk
tweez.me
twet.fr
twi.im
twip.us
twirl.at
twit.ac
twitterpan.com
twitterurl.org
twitthis.com
twiturl.de
twlr.me
twm5g.co
twou.co
tw.rog.gg
tw.sv
twtr.to
twtr.us
twurl.cc
twurl.nl
txdl.top
txtly.me
txul.cn
tyn.ee
u1.mnge.co
u2r.in
u2s.in
u6v.cn
uafly.co
ua.rog.gg
ub0.cc
u.bb
ubm.io
ubnt.link
ubr.to
uby.es
ucam.me
ucbexed.org
ucla.in
u.fail
ufcqc.link
ug.cz
ugp.io
ui8.ru
uiop.me
ukf.me
ukoeln.de
uk.rog.gg
ul3.ir
ulinks.net
ulmt.in
ul.rs
ul.to
ulvis.net
u.mavrev.com
ume.la
umlib.us
umu.link
unbig.me
unc.live
undrarmr.co
unfake.it
uni.cf
unipapa.co
unixgaming.dev
unlc.us
unr.ly
u.nu
uofr.us
uoft.me
uoo.lk
updating.me
upmchp.us
up.to
upup.to
upyun.online
upzat.com
ur1.ca
ur3.us
urbn.is
urb.tf
urizy.com
url2.fr
url365.club
url4.eu
url5.org
urlao.com
urlarea.com
urla.ru
urlbun.ch
urlbunch.com
url.cn
url.co.uk
urlcover.com
urlcut.com
urlcut.me
url.cy
urlday.cc
urlenco.de
urlgeni.us
urlhawk.com
urli.ai
url.ie
urlify.cn
urlin.it
urlink.io
urlis.net
urlkiss.com
urlnet.xyz
urloid.com
urlo.in
urloo.com
urlot.com
urlpire.com
urlr.me
urls.fr
urlshortene.com
urlshortener.fun
urlshortify.com
urlshortly.me
urlshort.me
urls.im
urls.kr
urlslit.com
urls.press
urlsshort.com
urluno.com
urlx.org
urly.co
urly.fi
urlzen.com
urlz.fr
urlzs.com
urt.io
urub.us
usanet.tv
usat.ly
u.shxj.pw
usm.ag
us.rog.gg
ustre.am
ut.ag
utfg.sk
utm.to
utn.pl
u.to
utraker.com
ux5.de
uxp.in
v5.gd
vaaa.fr
vai.la
valv.im
vaza.me
vb.ly
vbly.us
vd55.com
vercel.link
verd.in
v.gd
vgn.me
v.ht
viaalto.me
viaja.am
viddy.it
viid.me
vineland.dj
viraln.co
vi.sa
visitstat.xyz
visittly.com
vi.tc
vivo.tl
vk.cc
vk-cc.com
vk.sv
vl.am
vn.rog.gg
vntyfr.com
vodafone.uk
vogue.cm
voicetu.be
vo.la
volvocars.us
vonq.io
vov.li
v.redd.it
vrnda.us
vsb.li
vsll.eu
vt802.us
vtc.es
vtns.io
vtu.cc
vult.re
vurl.bz
vurl.com
vur.me
vvnt.co
vv.vg
vxn.link
vypij.bar
vz.to
vzturl.com
w0z.cn
w1p.fr
w3t.org
w5n.co
waa.ai
waad.co
wahoowa.net
wa.link
walkjc.org
walk.sc
wa.me
wapo.st
wapurl.co.uk
warby.me
warp.plus
wartsi.ly
washex.am
wa.sv
watchme.ml
way.to
wb1.eu
wbby.co
wb.md
wbur.fm
wbze.de
wcha.it
weall.vote
weare.rs
web99.eu
webrc.net
we.co
wed.li
wee.so
wef.ch
weibo.ws
wellc.me
wel.ly
wenk.io
westm.in
wf0.xin
wfts.tv
whatel.se
whcs.law
whereel.se
whi.ch
whoel.se
whrt.it
whr.tn
wideo.fr
w.idg.de
win.gs
winzgo.xyz
wipi.es
wi.se
wit.to
wjcf.co
wkf.ms
wls.co
wmojo.com
wndrfl.co
wn.nr
wo0.ru
wooo.tw
wo.ws
wpbeg.in
wp.me
wrctr.co
wrd.cm
wrem.it
wryh.at
wtc.la
w.tt
wun.io
wurl.co
wu.to
ww7.fr
wwf.to
wwhts.com
w.wiki
wwp.news
www1.to
www2.to
www3.to
www.shrunken.com
wwy.me
wyon.de
x2c.eu
x3.cx
xaddr.com
xa.sa
xav.cc
xbx.lv
x.co
xeeurl.com
xep.li
xerox.bz
xfin.tv
xfl.ag
xfru.it
xgam.es
x.gd
xgd.in
xib.me
xl8.eu
xlinkz.info
x.nu
xoe.cz
xor.tw
xpr.li
xprt.re
xq.ms
xqno.com
xqss.org
xr.com
xrds.ca
xrl.in
xrl.us
xrt.me
xt3.me
xtra.li
xtu.me
xua.me
xub.me
xurl.es
xurl.jp
xurls.co
xurls.org
xvirt.it
x.vu
xxl.frl
xxsurl.de
xy2.eu
xyvid.tv
xzb.cc
y2u.be
yadi.sk
yagoa.fr
yagoa.me
y.ahoo.it
yal.su
yatuc.com
yau.sh
yect.com
yelp.to
yep.it
yex.tt
yfrog.com
yhoo.it
yip.su
yiyd.com
yji.tw
ynews.page.link
yogh.me
yon.ir
yoolink.to
yoox.ly
youfap.me
your.ls
yourls.org
yourwish.es
youtu.be
ysear.ch
yu2.it
yubi.co
yugatech.ph
yuk.nu
yun.ir
yupptv.la
yvy.me
yweb.com
yyv.co
yzh.li
z0p.de
z23.ru
z9.fr
zapit.nu
zat.ink
za.uy
zaya.io
zcu.io
zc.vg
zd.net
zdrive.li
zdsk.co
zecz.ec
zeek.ir
zeep.ly
zeni.ws
zev.mobi
zez.kr
ziadi.co
zicbo.info
zi.ma
zi.mu
zi.pe
zip.li
zipmyurl.com
zip.net
zipr.ir
zipurl.fr
zitty.me
zkrat.me
zkr.cz
zkrt.cz
zln.do
zlra.co
zlr.my
zlw.re
zmb.me
znnn.net
zoho.to
zoodl.com
zopen.to
zovpart.com
zpag.es
zpr.io
zrge.eu
zsms.net
zti.me
zud.me
zuki.ie
zulucr.bz
zu.ly
zumlink.com
zuo.in
zuplo.link
zurb.us
zurins.uk
zurl.co
zurl.io
zurl.ir
zurl.ws
zws.im
zxc9.com
zxc.li
zynga.my
zyro.tech
zyva.org
zywv.us
zzb.bz
zz.gd
zzu.info
`

/**
 * Parse a raw domain list (one domain per line) into an array.
 * Handles comments (#), empty lines, whitespace.
 *
 * Lives in `shortener-lists.ts` so the settings page can parse and fetch lists
 * without pulling in the built-in list below.
 */
export { parseShortenerDomains as parseDomainList }

// Runtime set – initialized from built-in, can be updated with remote data
let customDomains: string[] = []
let remoteDomains: string[] = []
let shortenerDomains = new Set<string>(parseShortenerDomains(BUILTIN_RAW_LIST))

function rebuildSet() {
  shortenerDomains = new Set<string>([...parseShortenerDomains(BUILTIN_RAW_LIST), ...customDomains, ...remoteDomains])
}

/**
 * Replace the remotely fetched part of the list.
 *
 * Held as its own slice rather than folded into the set, so that adding a custom
 * domain later does not discard it – everything is merged in `rebuildSet`.
 */
export function updateShortenerList(domains: string[]): void {
  remoteDomains = domains.map(domain => domain.trim().toLowerCase()).filter(Boolean)
  rebuildSet()
}

/**
 * Add a user-defined shortener domain to the runtime set.
 */
export function addCustomShortener(domain: string): void {
  const d = domain.trim().toLowerCase()
  if (d && !customDomains.includes(d)) {
    customDomains.push(d)
    rebuildSet()
  }
}

/**
 * Load user-defined shortener domains (called on startup from storage).
 */
export function loadCustomShorteners(domains: string[]): void {
  // A link carries its host in this form, whatever letters the list was typed in
  customDomains = domains.map(asciiHost).filter(d => d.length > 0)
  rebuildSet()
}

/**
 * Get all user-defined shortener domains.
 */
export function getCustomShorteners(): string[] {
  return [...customDomains]
}

/**
 * Get the current count of known shortener domains.
 */
export function getShortenerCount(): number {
  return shortenerDomains.size
}

/**
 * Check if a hostname belongs to a known URL shortener service.
 * Also checks subdomains (e.g. custom.bit.ly).
 */
export function isShortenedUrl(hostname: string): boolean {
  // Walked from the hostname rather than over the set: the built-in list alone
  // is ~2.5 thousand domains, and it used to be read end to end for every link
  // on the page
  return matchesDomainSet(hostname.toLowerCase(), shortenerDomains)
}

/**
 * Short-link services that belong to a site, and the sites they belong to.
 *
 * On its own site such a link is the site's own way of writing links: every
 * outside link on X goes through t.co, YouTube shares as youtu.be. Whether
 * those are stopped there is the user's choice (`shortLinksOnOwnSite`). Kept
 * short and exact rather than guessed: a service missing here is simply
 * stopped as any short link is. A site's subdomains count as the site, so a
 * service is listed only where every subdomain is the company's own: not
 * WordPress (`wp.me`) or Tumblr (`tmblr.co`), where anybody's blog is a
 * subdomain and `wp.me` also shortens sites hosted anywhere. Amazon's
 * `amzn.to` is left out, since it would need every Amazon country site listed.
 */
export const SHORTENER_HOMES: Readonly<Record<string, readonly string[]>> = {
  't.co': ['x.com', 'twitter.com'],
  'youtu.be': ['youtube.com'],
  'lnkd.in': ['linkedin.com'],
  'redd.it': ['reddit.com'],
  'fb.me': ['facebook.com'],
  'pin.it': ['pinterest.com'],
  'flic.kr': ['flickr.com'],
  'spoti.fi': ['spotify.com'],
  'bbc.in': ['bbc.com', 'bbc.co.uk'],
  'nyti.ms': ['nytimes.com'],
  'g.co': ['google.com'],
  'aka.ms': ['microsoft.com'],
  'discord.gg': ['discord.com'],
}

/** The table's key for a host, walking its parents, so `www.t.co` is `t.co`. */
function homeKey(hostname: string): string | null {
  let rest = hostname.toLowerCase()
  while (rest) {
    if (Object.prototype.hasOwnProperty.call(SHORTENER_HOMES, rest))
      return rest
    const dot = rest.indexOf('.')
    if (dot === -1)
      return null
    rest = rest.slice(dot + 1)
  }
  return null
}

/**
 * Whether a link through this short-link host is the page's own service's.
 * Both names are walked up their parents, so `mobile.x.com` is X. A name with
 * a trailing dot (`x.com.`) matches nothing, which stops the link as before.
 */
export function isOwnServiceShortLink(linkHostname: string, pageHostname: string): boolean {
  const key = homeKey(linkHostname)
  if (!key)
    return false
  const page = pageHostname.toLowerCase()
  return SHORTENER_HOMES[key].some(home => page === home || page.endsWith(`.${home}`))
}

export interface ResolvedUrlResult {
  finalUrl: string
  finalHostname: string
  chain: string[] // full redirect chain including original URL
  status: 'resolved' | 'error' | 'timeout'
  error?: string
}

const MAX_REDIRECTS = 10
const RESOLVE_TIMEOUT_MS = 10000

/**
 * How much of a shortener's own page is worth reading.
 *
 * Only ever read to look for a meta-refresh or a `window.location` in the first
 * part of the document, and this is a page fetched from whatever URL somebody
 * put in front of the user. `response.text()` on that reads the whole thing into
 * memory first, however large it is.
 */
const MAX_HTML_BYTES = 512 * 1024

/**
 * Follow a short link to where it actually goes.
 *
 * Strategy:
 * 1. Primary: fetch with redirect:'follow' – browser follows all HTTP redirects,
 *    response.url gives the final URL. Works reliably in MV3 service workers.
 * 2. If the final URL is still on a known shortener (JS redirect), read the page
 *    and look for a meta-refresh or a `window.location`.
 *
 * What `chain` holds is worth being precise about, because it is shown to the
 * user. It is the list of addresses this code *saw*, not every hop the request
 * made: `redirect: 'follow'` hands back only where it ended up, and a manual
 * follow is not possible – a cross-origin redirect read that way comes back
 * opaque, with no Location to read. So an ordinary HTTP redirect appears as one
 * step from the start to the end, and only a hop this code had to make itself,
 * by reading a page and finding a redirect in it, appears in between.
 */
/**
 * Whether following a link may take the next step to this address.
 *
 * Only http and https, and not to an address that is plainly in the user's
 * own network: a short link whose page sends it on to `http://192.168.1.1/…`
 * would otherwise have the extension make that request, from inside the
 * network, to the router. "Plainly" because a public name can point at a
 * private address, and only a DNS lookup would tell. A name
 * the user listed as a short-link service themselves is let through, since a
 * company's own `go/` links live on exactly such a name.
 *
 * Checked before every step this code takes itself. An HTTP redirect is
 * followed by the browser and cannot be stopped half way, so an address that
 * turns up that way is caught only once it is reached, and reported the same.
 */
export function isRefusedTarget(target: string): boolean {
  if (!isHttpUrl(target))
    return true
  const hostname = getHostname(target)
  if (!hostname)
    return true
  const kind = classifyHost(hostname)
  return (kind === 'local' || kind === 'private-ip') && !isShortenedUrl(hostname)
}

export async function resolveUrlChain(url: string): Promise<ResolvedUrlResult> {
  const chain: string[] = [url]
  let currentUrl = url
  const refused = (): ResolvedUrlResult => ({
    finalUrl: currentUrl,
    finalHostname: getHostname(currentUrl) || '',
    chain,
    status: 'error',
    error: 'refused',
  })
  if (isRefusedTarget(url))
    return refused()
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), RESOLVE_TIMEOUT_MS)

  try {
    for (let i = 0; i < MAX_REDIRECTS; i++) {
      // Use redirect:'follow' – browser handles all HTTP 3xx automatically
      // response.url contains the final URL after all redirects
      const response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        // Nothing that says who is asking. With cookies the shortener, and every
        // site the link passes through, would see the user's logged-in session
        // for a link they have not opened. From the background the referrer is
        // the extension's own page, which names the extension.
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: {
          // Some shorteners check User-Agent and serve different content to bots
          Accept: 'text/html,application/xhtml+xml,*/*',
        },
      })

      const finalUrl = response.url
      if (finalUrl && finalUrl !== currentUrl && isHttpUrl(finalUrl)) {
        chain.push(finalUrl)
        currentUrl = finalUrl
      }

      if (isRefusedTarget(currentUrl)) {
        await response.body?.cancel().catch(() => {})
        return refused()
      }

      // If we landed on a known shortener, try to extract JS/meta redirect from HTML
      const currentHostname = getHostname(currentUrl)
      if (currentHostname && isShortenedUrl(currentHostname)) {
        // A page too large to read is not a failure to resolve. The HTTP
        // redirects have already been followed by then, so `currentUrl` is a
        // real answer - throwing here discarded it and reported an error for a
        // link that had been resolved.
        let html = ''
        try {
          html = await readTextBounded(response, MAX_HTML_BYTES)
        }
        catch {
          await response.body?.cancel().catch(() => {})
        }

        const extractedUrl = html ? extractRedirectFromHtml(html, currentUrl) : null
        if (extractedUrl && extractedUrl !== currentUrl) {
          chain.push(extractedUrl)
          currentUrl = extractedUrl
          if (isRefusedTarget(currentUrl))
            return refused()
          continue // follow the extracted URL
        }
      }
      else {
        // Nothing here is going to be read, so the transfer is stopped rather
        // than left running for a body nobody wants
        await response.body?.cancel().catch(() => {})
      }

      // Done – landed on a non-shortener or no more redirects found
      break
    }

    const finalHostname = getHostname(currentUrl) || ''
    return {
      finalUrl: currentUrl,
      finalHostname,
      chain,
      status: 'resolved',
    }
  }
  catch (err) {
    const finalHostname = getHostname(currentUrl) || ''

    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        finalUrl: currentUrl,
        finalHostname,
        chain,
        status: 'timeout',
        error: 'timeout',
      }
    }

    return {
      finalUrl: currentUrl,
      finalHostname,
      chain,
      status: 'error',
      error: String(err),
    }
  }
  finally {
    clearTimeout(timeout)
  }
}

/**
 * Extract redirect URL from HTML content (meta-refresh, JS redirects).
 */
function extractRedirectFromHtml(html: string, baseUrl: string): string | null {
  // <meta http-equiv="refresh" content="0;url=...">
  const metaMatch = html.match(/<meta[^>]+http-equiv\s*=\s*["']?refresh[^>]+content\s*=\s*["']?\d+\s*;\s*url\s*=\s*["']?([^"'\s>]+)/i)
  if (metaMatch?.[1]) {
    const resolved = resolveRelativeUrl(metaMatch[1], baseUrl)
    if (isHttpUrl(resolved))
      return resolved
  }

  // window.location = "..." or window.location.href = "..."
  const jsLocMatch = html.match(/window\.location(?:\.href)?\s*=\s*["']([^"']+)["']/i)
  if (jsLocMatch?.[1]) {
    const resolved = resolveRelativeUrl(jsLocMatch[1], baseUrl)
    if (isHttpUrl(resolved))
      return resolved
  }

  // document.location = "..." or document.location.href = "..."
  const docLocMatch = html.match(/document\.location(?:\.href)?\s*=\s*["']([^"']+)["']/i)
  if (docLocMatch?.[1]) {
    const resolved = resolveRelativeUrl(docLocMatch[1], baseUrl)
    if (isHttpUrl(resolved))
      return resolved
  }

  // location.replace("...")
  const replaceMatch = html.match(/location\.replace\(\s*["']([^"']+)["']\s*\)/i)
  if (replaceMatch?.[1]) {
    const resolved = resolveRelativeUrl(replaceMatch[1], baseUrl)
    if (isHttpUrl(resolved))
      return resolved
  }

  return null
}

function resolveRelativeUrl(url: string, base: string): string {
  try {
    return new URL(url, base).href
  }
  catch {
    return url
  }
}

function isHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  }
  catch {
    return false
  }
}

function getHostname(url: string): string | null {
  try {
    return new URL(url).hostname
  }
  catch {
    return null
  }
}

/**
 * Where a short link was found to go, kept for a while.
 *
 * A success is worth five minutes: the destination of a shortened link does not
 * usually move, and the same link often appears several times on a page.
 *
 * A failure is worth ten seconds and no more. A network blip used to be
 * remembered for the same five minutes, so the Retry button handed back the
 * error it had just been shown - which, for a button whose entire purpose is to
 * try again, is the one thing it must never do.
 *
 * Bounded, because a long-lived Firefox background page can meet a great many
 * links, and an entry costs a URL and a chain of them.
 */
const resolvedUrlCache = new Map<string, { result: ResolvedUrlResult, timestamp: number }>()
const RESOLVE_CACHE_TTL_MS = 300_000 // 5 minutes
const RESOLVE_FAILURE_TTL_MS = 10_000
const RESOLVE_CACHE_MAX_ENTRIES = 500

function cacheLifetime(result: ResolvedUrlResult): number {
  return result.status === 'resolved' ? RESOLVE_CACHE_TTL_MS : RESOLVE_FAILURE_TTL_MS
}

export function getCachedResolvedUrl(url: string): ResolvedUrlResult | null {
  const cached = resolvedUrlCache.get(url)
  if (!cached)
    return null

  if (Date.now() - cached.timestamp < cacheLifetime(cached.result))
    return cached.result

  // Dropped on the way past rather than left to sit until the same URL is asked
  // about again, which for most of them is never
  resolvedUrlCache.delete(url)
  return null
}

export function setCachedResolvedUrl(url: string, result: ResolvedUrlResult): void {
  // Oldest first, which is insertion order for a Map that deletes on expiry
  if (resolvedUrlCache.size >= RESOLVE_CACHE_MAX_ENTRIES) {
    const oldest = resolvedUrlCache.keys().next()
    if (!oldest.done)
      resolvedUrlCache.delete(oldest.value)
  }
  resolvedUrlCache.set(url, { result, timestamp: Date.now() })
}

/** Forget what is known about one URL, so the next ask really asks. */
export function clearCachedResolvedUrl(url: string): void {
  resolvedUrlCache.delete(url)
}

/**
 * Load both the user's own shortener domains and the last fetched remote list.
 * Call once on startup in every context that resolves shortened links.
 */
export async function loadShortenersFromStorage(): Promise<void> {
  const stored = await browser.storage.local.get(['customShorteners', STORAGE_KEY_REMOTE_SHORTENERS])

  // Applied even when empty. Storage is the source of truth for both layers, and
  // a list the user has just cleared has to leave the runtime set with it.
  loadCustomShorteners((stored.customShorteners as string[]) || [])

  const remote = stored[STORAGE_KEY_REMOTE_SHORTENERS] as { domains?: string[] } | undefined
  updateShortenerList(remote?.domains || [])
}
