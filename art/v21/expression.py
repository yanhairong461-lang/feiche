from form import *

def face(w,head,body):
    i,h,m=w.i,w.head,w.m
    c=V((0,.01,h))
    gaze=part(w,'eyes',(0,-.28,h+.056))
    if i==1:
        for s in signs:
            a=w.parts['arm_'+('l' if s>0 else 'r')]
            oval(a,(s*.294,-.212,1.145),(.101,.132,.087),'pearl',11,7)
            oval(a,(s*.351,-.212,1.161),(.047,.066,.042),'teal',9,5)
        glow=part(w,'smile',(0,0,h),'beam')
        for s in signs:
            tube(glow,[(s*x,y,h+z) for x,y,z in [(.059,-.456,.024),(.079,-.451,.074),(.113,-.44,.091),(.148,-.429,.067),(.171,-.421,.018)]],.018,'teal')
            ring(glow,(s*.451,.01,h),X,.102,.015,'teal')
            ring(head,(s*.443,.01,h),X,.154,.02,'snow')
            disk(head,(s*.45,.01,h),X,.086,.012,'glass')
        tube(glow,[(-.056,-.449,h-.053),(0,-.448,h-.078),(.055,-.449,h-.053)],.011,'cyan')
        disk(body,(0,-.128,1.244),-Y,.126,.08,'gun')
        disk(body,(0,-.174,1.244),-Y,.082,.018,'teal')
        return
    if i!=3:
        px,py,pz,rx,rz=[(.132,-.286,.063,.105,.132),(),(.127,-.259,.048,.103,.136),(),(.141,-.296,.032,.105,.111),(.131,-.244,.045,.106,.139)][i]
        for s in signs:
            begin=len(gaze.v)
            eye=V((s*px,py,h+pz))
            oval(gaze,eye+Z*.009,(rx+.013,.057,rz+.011),'ember' if i==0 else 'navy' if i==5 else 'rock' if i==4 else 'orange',13,8)
            oval(gaze,eye-Y*.021,(rx,.066,rz),'cream' if i==4 else 'snow',14,8)
            iris=eye-Y*.081-X*s*.008-Z*.002
            oval(gaze,iris,(.063,.028,rz*.7),['horn','','orange','','iris','marine'][i],12,7)
            oval(gaze,iris-Y*.019,(.048,.023,rz*.568),'black',11,7)
            oval(gaze,iris-Y*.039+Z*.036-X*.013,(.021,.013,.024),'snow',7,4)
            # Set each socket tangent to the curved cheek, including the glints.
            for v in gaze.v[begin:]:
                local=v+gaze.pivot-eye
                local.y*=.65
                v.xyz=eye+Matrix.Rotation(s*.37,3,'Z')@local-gaze.pivot
                v.y+=[.004,0,.013,0,.003,.006][i]
            brow='ember' if i==0 else 'rock' if i==4 else 'orange' if i==2 else 'indigo'
            sweep(head,[(s*.041,py-.013,h+.151,.012),(s*.109,py+.018,h+.202,.035),(s*.19,py+.042,h+.214,.024),(s*.251,py+.11,h+.19,.004)],brow,7)
    else:
        oval(gaze,c-Y*.316+Z*.087,(.243,.162,.247),'snow',18,10)
        ring(gaze,(0,-.358,h+.087),Y,.236,.022,'plum',24)
        for a,b,k in [(.133,.472,'iris'),(.094,.491,'black')]:
            oval(gaze,(.018,-b,h+.085),(a,.043,a*1.074),k,16,9)
        oval(gaze,(-.019,-.531,h+.139),(.036,.017,.036),'snow',9,6)
    if i==0:
        for s in signs:
            oval(head,(s*.117,-.511,h+.003),(.041,.023,.027),'ember',9,6)
            sweep(head,[(s*.291,.028,h+.026,.086),(s*.414,.143,h+.098,.054),(s*.477,.236,h+.15,.004)],'ruby')
        oval(head,(0,-.286,h-.23),(.24,.233,.104),'belly',16)
    # Raised corners, dark inner lip, lower tongue and incisors
    width,depth,z,opening=[(.218,.519,-.173,.079),(),(.171,.33,-.122,.083),(.224,.403,-.166,.119),(.212,.354,-.124,.087),(.161,.311,-.12,.074)][i]
    def mouth(u,v):
        height=.077*u*u+v*opening*(1-u*u)**.65
        if i in (2,5):
            y=depth-.107+.109*sqrt(max(.0,1-(u*width/(width+.041))**2-((height+.003)/.132)**2))
            cheek=(.319 if i==2 else .303)*sqrt(max(.0,1-(u*width/.332)**2-((z+height)/.33)**2))-.01
            return V((width*u,-max(y,cheek)-.009,h+z+height))
        return V((width*u,-depth+.097*u*u+.018*max(0,-v),h+z+height))
    if i in (2,5):
        oval(head,(0,-depth+.107,h+z-.003),(width+.041,.109,.132),m,14,9)
    for k,v0,v1,span in [('lip',-1,1,1),('coral',-.91,-.36,.585),('cream',.58,.95,.649)]:
        head.surface([[mouth(j*span/7,v)-Y*(0 if k=='lip' else .009) for j in range(-7,8)] for v in [v0+(v1-v0)*q*.25 for q in range(5)]],k,False)
    for s in signs:
        if i in (0,3):
            x=mouth(.674*s,.82)-Y*.014
            sweep(head,[(*x,.031),(*(x-Z*.078),.002)],'cream',7)
        if i==3:
            for j in range(2):
                oval(head,(s*(.334+.056*j),-.256+.05*j,h-.057+.087*j),(.049,.042,.053),'pink',8,5)
        if i==0:
            for j in range(3):
                oval(head,(s*(.291+.019*j),-.18+.061*j,h-.043-.026*j),(.042,.05,.048),'scarlet',8,5)
            for j in range(3):
                ring(head,(s*(.21+.02*j),.105+.061*j,h+.274+.042*j),V((s*.25,.88,.55)),.092-.014*j,.008,'orange',11)
        if i==5:
            for j in range(2):
                sweep(head,[(s*.259,-.045,h-.042-j*.043,.064),(s*.366,.087,h+.022-j*.101,.077),(s*.464,.255,h+.139-j*.148,.003)],'marine' if j==0 else 'aqua')
            tube(head,[(s*.192,.132,h+.23),(s*.211,.285,h+.251),(s*.236,.431,h+.224)],.011,'cyan',5)
        if i==2:
            sweep(head,[(s*.106,-.038,h+.223,.112),(s*.138,.11,h+.349,.108),(s*.19,.367,h+.508,.004)],'yellow')
        if i==4:
            for j in range(8):
                t=(j+.4)*.365
                x=s*.344*cos(t)
                y=-.169+.049*(j%3)
                z=h+.156+.156*sin(t)
                sweep(head,[(x,y,z,.059),(x*1.16,y+.027,z+.058,.083),(x*1.35,y+.089,z+.142-.124*abs(cos(t)),.003)],'lime' if j%2 else 'leaf',6)
            center=V((s*.259,-.238,h+.216))
            for j in range(5):
                a=tau*j/5
                oval(head,center+V((.051*cos(a),0,.051*sin(a))),(.039,.029,.037),'pink' if s<0 else 'snow',6,4)
            oval(head,center-Y*.033,(.028,)*3,'taxi',7,4)
    if i==0:
        for s in signs:
            wing=w.parts['wing_'+('l' if s>0 else 'r')]
            for x,y,z in [(.362,.438,1.295),(.55,.594,1.292),(.712,.664,1.271)]:
                tube(wing,[(s*.359,.343,1.595),(s*(x+.35)*.5,(y+.343)*.5,1.434),(s*x,y,z)],.012,'ember',5)
        for j in range(5):
            z=1.132+.071*j
            tube(body,[(-.117,-.135,z+.015),(0,-.183,z),(.117,-.135,z+.015)],.009,'horn',5)
        # Curled tail tucked behind the backrest
        sweep(body,[(.217,.255,1.253,.083),(.282,.459,1.261,.07),(.235,.637,1.303,.067),(.044,.752,1.257,.062),(-.172,.684,1.349,.012)],'ruby')
    if i==4:
        for s in signs:
            oval(body,(s*.164,-.112,w.shoulder-.097),(.177,.142,.167),'sand',9,6,.695)
            for j in range(3):oval(body,(s*(.272+.066*j),-.027,w.shoulder+.152),(.078,.084,.071),'leaf',7,4)
    if i==4:
        for j in range(13):
            a=tau*j/13
            x=.312*sin(a)
            z=h+.159+.117*cos(a*2)
            sweep(head,[(x,.193,z,.104),(x*1.09,.311,z-.087,.097),(x*1.14,.354,z-.246,.003)],'leaf' if j%2==0 else 'lime',7)
        for j in range(5):
            oval(head,((j-2)*.11,.298,h-.097+.033*(j%2)),(.111,.077,.141),'rock',7,5,.654)
    if i==2:
        tube(body,[(-.068,-.126,1.45),(.043,-.156,1.363),(-.056,-.144,1.365),(.024,-.127,1.252)],.034,'cream')
    if i==5:
        oval(body,(0,-.096,1.221),(.131,.067,.225),'cyan')
        for s in signs:
            sweep(head,[(s*.17,.117,h-.061,.103),(s*.266,.33,h-.015,.124),(s*.286,.538,h+.114,.066),(s*.252,.644,h+.215,.003)],'marine',10)
            tube(head,[(s*.329,.234,h-.065),(s*.351,.359,h-.025),(s*.34,.444,h+.05)],.012,'cyan',5)
    if i==4:
        for s in signs:
            for j in range(6):
                t=tau*j/6
                oval(body,(s*(.375+.099*cos(t)),-.077+.068*sin(t),1.661+.04*cos(t)),(.071,.076,.053),'leaf' if j%2 else 'lime',7,4)
            tube(body,[(s*.542,.055,1.514),(s*.545,-.056,1.516),(s*.524,-.068,1.58),(s*.528,.012,1.591),(s*.548,.028,1.542)],.017,'sand',5)
    for s in signs:
        arm=w.parts['arm_'+('l' if s>0 else 'r')]
        grip=V((s*.223,-.373,w.shoulder-.121))
        for j in range(3):
            oval(arm,grip+V((s*.018,-.059,.049*(j-1))),(.068,.052,.032),m,7,4)
        oval(arm,grip+V((-s*.062,.004,.057)),(.043,.049,.065),m,7,4)
        if i==4:
            oval(arm,(s*.387,-.189,w.shoulder-.155),(.138,.144,.144),'rock',9,6,.7)
