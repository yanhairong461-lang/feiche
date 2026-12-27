from form import *
def rider(w):
    i,m,h=w.i,w.m,w.head
    body=part(w,'pilot',(0,.127,w.seat))
    wide=[.242,.237,.196,.248,.364,.183][i]
    y=.083
    body.turn((0,y,w.seat),Z,[(0,wide*.73,.178),(.082,wide,.216),(.229,wide*.849,.188),(w.shoulder-w.seat-.068,wide*1.07,.226),(w.shoulder-w.seat+.037,wide,.158),(w.shoulder-w.seat+.124,wide*.54,.116)],m,16,True,1,X)
    sweep(body,[(0,.11,w.shoulder,.153),(0,.038,h-.134,.162)],'gun' if i==1 else m)
    if i==0:oval(body,(0,-.068,1.261),(.167,.113,.315),'belly')
    if i==4:oval(body,(0,.026,1.409),(.39,.258,.277),'rock',14,8,.74)
    for s in signs:
        foot=(s*.166,-.393,w.seat-.078)
        sweep(body,[(s*.116,.098,w.seat+.101,.107),(s*.16,-.246,w.seat+.126,.099),(s*.166,-.282,w.seat+.087,.091),(*foot,.064)],m)
        oval(body,foot,(.093,.063,.057),m,9,5)
        shoulder=V((s*wide,.026,w.shoulder))
        grip=V((s*.223,-.373,w.shoulder-.121))
        arm=part(w,'arm_'+('l' if s>0 else 'r'),shoulder)
        elbow=(shoulder+grip)/2+X*s*.093-Z*.112
        a=[.084,.073,.066,.072,.099,.061][i]
        sweep(arm,[(*shoulder,a*.76),(*(shoulder.lerp(elbow,.35)),a*1.12),(*elbow,a*.84),(*(elbow.lerp(grip,.45)),a),(*grip,a*.74)],'gun' if i==1 else m)
        oval(arm,grip,(a*1.27,a*1.19,a*1.24),'gun' if i==1 else m,10,6)
    c=V((0,.01,h))
    head=part(w,'helmet',c)
    if i==0:
        oval(head,c,(.358,.358,.344),m,20,12)
        oval(head,c-Y*.319-Z*.058,(.272,.246,.153),m,16,9)
        for s in signs:
            sweep(head,[(s*.19,.024,h+.21,.108),(s*.244,.164,h+.309,.084),(s*.296,.29,h+.399,.068),(s*.304,.384,h+.456,.038),(s*.274,.421,h+.549,.004)],'horn',11)
        for j in range(4):
            sweep(head,[(0,.097+j*.063,h+.269-j*.145,.108),(0,.276+j*.067,h+.313-j*.153,.102),(0,.441+j*.055,h+.41-j*.181,.006)],'ember')
        for s in signs:
            wing=part(w,'wing_'+('l' if s>0 else 'r'),(s*.196,.258,1.388))
            edge=[(.159,.225,1.36),(.359,.343,1.601),(.583,.489,1.567),(.755,.61,1.421),(.884,.705,1.274)]
            tube(wing,[(x*s,y,z) for x,y,z in edge],.034,'ruby')
            lower=[(.162,.26,1.281),(.362,.438,1.295),(.55,.594,1.292),(.712,.664,1.271),(.884,.705,1.274)]
            rows=[]
            for j in range(4):
                a,b=V(edge[j]),V(edge[j+1])
                c,d=V(lower[j]),V(lower[j+1])
                for t in (0,.33,.67):
                    bottom=c.lerp(d,t)+Z*(.073*sin(pi*t))
                    top=a.lerp(b,t)+Z*(.022*sin(pi*t))
                    rows.append([(s*p.x,p.y,p.z) for p in (bottom,bottom.lerp(top,.52)+Y*.024,top)])
            rows.append([(s*.884,.705,1.274+v) for v in (0,.002,.004)])
            wing.surface(rows,'horn',False,False,s>0)
    elif i==1:
        oval(head,c,(.428,.393,.399),m,20,12,.91)
        oval(head,c-Y*.19,(.368,.284,.331),'glass',18,10)
        for s in signs:disk(head,c+X*s*.401,X,.15,.089,'metal')
    elif i==2:
        oval(head,c,(.326,.319,.334),m,18,11)
        for j in range(7):
            a=tau*j/7
            sweep(head,[(.171*sin(a),.081,h+.15*cos(a)+.059,.156),(.254*sin(a),.298,h+.245*cos(a)+.14,.132),(.323*sin(a),.451,h+.284*cos(a)+.16,.074),(.394*sin(a),.55+.056*cos(a),h+.318*cos(a)+.19,.006)],'taxi' if j%2 else m,10)
    elif i==3:
        oval(head,c,(.455,.412,.442),m,22,14)
        oval(body,(0,.061,1.366),(.314,.268,.289),m,16,10)
        for s in signs:
            tip=V((s*.342,.031,h+.635))
            rod=part(w,'feel_'+('l' if s>0 else 'r'),(s*.141,0,h+.346))
            tube(rod,[(s*.141,0,h+.346),(s*.215,0,h+.539),tip],.028,m)
            oval(rod,tip,(.081,)*3,m)
    elif i==4:
        oval(head,c,(.391,.341,.345),m,16,10,.734)
        for s in signs:oval(body,(s*.351,.042,w.shoulder),(.197,.21,.194),'rock',11,7,.73)
        for j in range(9):
            t=j*tau/9
            oval(head,(.294*sin(t),.117+.18*cos(t),h+.177+.11*cos(t)),(.175,.151,.149),'leaf',10,5)
    else:
        oval(head,c,(.332,.303,.329),m,18,11)
        for j in range(5):
            a=(j-2)*.86
            sweep(head,[(.158*sin(a),.064,h+.18*cos(a),.161),(.231*sin(a),.265,h+.252*cos(a),.142),(.288*sin(a),.455,h+.215*cos(a),.086),(.291*sin(a),.631,h+.282*cos(a)+.075,.004)],'blue',9)
    if i==5:
        sweep(head,[(0,-.044,h+.229,.105),(-.044,.157,h+.316,.115),(-.08,.353,h+.355,.073),(-.113,.529,h+.269,.005)],'marine',11)
    return head,body
