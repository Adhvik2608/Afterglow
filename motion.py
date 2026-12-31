"""Shared Vesper character clips. Execute after the 13-bone armatures exist.
Local orientation channels stay editable. Frame one and the end key match on
all loops. The greeting starts and ends with the resting stance.
"""
def install_driver_motion():
    import bpy
    import math
    from mathutils import Quaternion, Vector
    sin, cos, pi = math.sin, math.cos, math.pi
    tau = 2 * pi
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start = 1
    scene.frame_end = 121
    rigs = [o for o in scene.objects if o.type == 'ARMATURE' and all(n in o.pose.bones for n in names)]
    if not rigs:
        raise RuntimeError('Build the Vesper armatures before adding motion')
    master = rigs[0]
    anim = master.animation_data_create()
    bones = [master.pose.bones[n] for n in names]
    bind = [b.bone.matrix_local.to_quaternion() for b in bones]
    for rig in rigs:
        for n in names:
            rig.pose.bones[n].rotation_mode = 'QUATERNION'

    def clamp(x, lo=0, hi=1):
        return max(lo, min(hi, x))

    def ease(t):
        t = clamp(t)
        return t*t*(3-2*t)

    def xyz(pitch=0, yaw=0, roll=0):
        # Game Y up, -Z forward. Blender Z up, +Y forward.
        return Quaternion((0, 0, 1), yaw) @ Quaternion((1, 0, 0), pitch) @ Quaternion((0, -1, 0), roll)

    def pose(mode, t, frame):
        phase = tau*t
        walk = mode == 'Walk'
        run = mode == 'Run'
        moving = walk or run
        wave = min(ease(t/.26), ease((1-t)/.28)) if mode == 'Greeting' else 0
        beat = sin(phase+.45)
        breath = sin(phase)
        look = sin(phase+.31)*.086+sin(2*phase)*.026
        hip = (.821 if run else .846 if walk else .884)
        hip += (-.029 if run else .018)*cos(2*phase) if moving else .003*breath
        sway = (.036 if walk else .021)*sin(phase+.16) if moving else .017+.011*beat
        roll = sway*.83
        twist = (.14 if run else .104)*cos(phase) if moving else .053+.025*beat
        lean = .259 if run else .08 if walk else .027+.011*breath
        pose_q = [None]*13
        pose_q[12] = xyz(.013, -twist*.61, roll)
        pose_q[0] = xyz(-lean, twist, -roll*.87)
        pose_q[1] = xyz(-lean*.34+.023*cos(phase*2), look+.04*twist, -.031-.018*beat)
        for side in range(2):
            j = side*2-1
            u = (t+side*.5)%1
            stance = .374 if run else .57
            width = .664 if run else .574
            lifted = 0.
            if u < stance:
                z = (u/stance-.5)*width
            else:
                q = (u-stance)/(1-stance)
                z = (.5-ease(q))*width
                lifted = sin(pi*q)**2
            height = .074
            pitch = 0.
            if moving:
                height += lifted*(.251 if run else .133)
                pitch = -lifted*(.78 if run else .4)+.125*cos(phase+j*.05)*(-j)
            else:
                z = j*.089
            # Analytical sagittal IK uses the actual rig's unequal links.
            upper, lower = abs(tips[6+side][1]), abs(tips[8+side][1])
            y = hip-height+j*.1*roll
            d = clamp(math.hypot(y,z), .15, upper+lower-.001)
            alpha = math.atan2(-z,y)
            beta = math.acos(clamp((d*d+upper*upper-lower*lower)/(2*d*upper),-1,1))
            gamma = math.acos(clamp((d*d+lower*lower-upper*upper)/(2*d*lower),-1,1))
            pose_q[6+side] = xyz(alpha+beta, -.038*j, .053*j-sway*.72)
            pose_q[8+side] = xyz(alpha-gamma, -.028*j, .041*j-sway*.96)
            pose_q[10+side] = xyz(pitch,-.099*j)
            swing = j*cos(phase)*(.79 if run else .473) if moving else -.11+j*.038+.029*breath
            lift = wave if side else 0
            arm = swing-(.5 if run else .197 if walk else 0)
            bend = 1.29 if run else .52 if walk else .292+.061*j
            pose_q[2+side] = xyz(arm*(1-lift)+1.18*lift, -.07*j, j*(.155+.784*lift))
            pose_q[4+side] = xyz((arm+bend)*(1-lift)+(2.86+.091*sin(phase*4))*lift,
                                -.059*j, j*(.005+lift*(.13+.359*sin(phase*4))))
        # A parent's final orientation is cancelled once; no dependency graph
        # updates, auto-keying or destructive mesh operations are required.
        for i, b in enumerate(bones):
            parent = b.parent
            relative = pose_q[i]
            if parent:
                idx = names.index(parent.name)
                relative = pose_q[idx].inverted() @ relative
            orientation = bind[i].inverted() @ relative @ bind[i]
            if orientation.w < 0:
                orientation.negate()
            b.rotation_quaternion = orientation
            b.keyframe_insert(data_path='rotation_quaternion', frame=frame, group=names[i])
        bones[12].location = bind[12].inverted() @ Vector((sway, 0, hip-roots[12][1]))
        bones[12].keyframe_insert(data_path='location', frame=frame, group=names[12])

    clips = {}
    for mode, duration, interval in [('Idle',120,4),('Walk',30,1),('Run',20,1),('Greeting',96,2)]:
        clip = bpy.data.actions.new('Vesper · '+mode)
        clip.use_fake_user = True
        clip.use_frame_range = True
        clip.frame_start = 1
        clip.frame_end = duration+1
        clip.use_cyclic = mode != 'Greeting'
        if hasattr(clip,'slots'):
            slot = clip.slots.new('OBJECT', 'Vesper driver')
        anim.action = clip
        if hasattr(clip,'slots'):
            anim.action_slot = slot
        for f in range(0, duration+1, interval):
            pose(mode, f/duration, f+1)
        clips[mode] = clip
    for rig in rigs:
        anim = rig.animation_data_create()
        anim.action = clips['Idle']
        if hasattr(clips['Idle'],'slots'):
            anim.action_slot = clips['Idle'].slots[0]
    scene.frame_set(1)
    bpy.context.view_layer.update()
    print('Vesper motion:', len(rigs), 'rigs,', len(clips),'shared editable clips')

install_driver_motion()
