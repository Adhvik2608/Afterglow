import {tuning,tuningMenu} from './input-tuning.js'
import {reticleSetting} from './crosshair.js'
export const defaults={...tuning,touchLayout:'stick',touchGain:1,touchSide:'left',touchBuzz:true,crosshair:'simple',hoverLook:true,arrowStrafe:false,syncCap:false,adaptive:true,bindings:{},subtitles:true,station:0,palette:'default',assist:'partial',scale:1,stable:false,difficulty:'pro',bestGhost:false,stats:false,camera:2,mute:false,radio:true,quality:'auto',pacing:'quality',cap:40,resolution:1,interpolate:true,bloom:true,volumetric:true,grade:true,sharpen:true,visor:true,wheel:'buttons',windowMode:'window',transmission:'auto',abs:true,tcs:true,stm:true,ffb:false}
export const settingsList=[
 ['touchSide','Steering hand',['left','right'],['Left','Right']],
 ['touchGain','Touch response',[1,1.22,.78],['Standard','Quick','Precise']],
 ['touchBuzz','Phone vibration',[true,false],['On','Off']],
 ['touchLayout','Touch steering',['stick','arrows'],['Joystick','Arrows']],
 ['quality','Graphics',['auto','eco','mp','balanced','showcase'],['Auto','iGPU-Survival','Balanced-MP','High-Upscale','Ultra-Ref']],
 ['pacing','Frame pacing',['quality','lock','ls'],['Quality','100 FPS Lock','Lossless Scaling']],
 ['cap','LS base cap',[30,40,50,60],['30 FPS','40 FPS','50 FPS','60 FPS']],
 ['windowMode','LS display',['window','borderless'],['Windowed','Borderless preference']],
 ['syncCap','Game V-Sync cap',[false,true],['Off','Match display']],
 ['adaptive','Dynamic scale',[true,false],['Auto · p95','Fixed']],
 ['resolution','Scale ceiling',[1,.85,.7,.55,.35],['100%','85%','70%','55%','35%']],
 ['interpolate','Race motion',[true,false],['Interpolated','Native steps']],
 ['stats','Performance meter',[false,true],['Off','On']],
 ['bloom','Emissive bloom',[false,true],['Off','Adaptive']],
 ['volumetric','Volumetric light',[false,true],['Off','Adaptive']],
 ['grade','Color grading',[false,true],['Off','Adaptive']],
 ['sharpen','Spatial upscale',[true,false],['Adaptive sharp','Bilinear']],
 ['visor','Visor droplets',[true,false],['Adaptive','Off']],
 ['subtitles','Radio subtitles',[true,false],['On','Off']],
 ['camera','Starting race view',[2,0,1,4],['Driver','Chase','Wide','F1 Special']],
 ['transmission','Race gearbox',['auto','manual','clutch'],['Automatic','Manual','Manual + clutch']],
 ['abs','Race ABS',[true,false],['On','Off']],
 ['tcs','Race TCS',[true,false],['On','Off']],
 ['stm','Race stability',[true,false],['On','Off']],
 ['wheel','Wheel pedals',['buttons','split','combined'],['Triggers','Axes 2 + 3','Shared axis 2']],
 ['ffb','Controller rumble',[false,true],['Off','On']],
 ['assist','Steering assist',['partial','full','off'],['Partial','Full','Off']],
 ['radio','Station audio',[true,false],['On','Off']],
 ['bestGhost','Personal best ghost',[false,true],['Off','On']],
 ['hoverLook','Mouse look',[false,true],['Hold to drag','Free look'],'Free look turns the camera with mouse movement alone. Hold to drag turns it only while you hold a mouse button. While mouse steering is on, this choice still applies on foot.'],
 reticleSetting,
 ['arrowStrafe','On-foot arrows',[false,true],['Turn','Move sideways']],
 ...tuningMenu,
 ['stable','Steady camera',[false,true],['Off','On']],
 ['palette','Color vision',['default','protanopia','deuteranopia','tritanopia'],['Standard','Protanopia','Deuteranopia','Tritanopia']],
 ['scale','HUD text',[1,1.25,1.5],['100%','125%','150%']]
]

// Every setting has one source of truth for UI, validation, defaults and the JSON schema.
const range=(lo,hi,step)=>Array.from({length:1+Math.round((hi-lo)/step)},(_,i)=>+(lo+step*i).toFixed(3))
function add(key,label,value,choices=[false,true],names=['Off','On'],tip=''){
 defaults[key]=value
 settingsList.push([key,label,choices,names,tip])
}
function slider(key,label,v,a,b,d,suffix='%'){
 const vals=range(a,b,d);add(key,label,v,vals,vals.map(n=>n+suffix))
}
add('layout','Gamepad layout','standard',['standard','swap','south'],['Standard','Swap pedals','Steer on right stick'])
add('invert','Invert vertical look',false)
add('mouseSteering','Mouse steering',false,[false,true],['Off','On'],'Move left or right to steer. The wheels ease straight when you stop. Steering keys take priority. Right-drag to look around in Free Roam.')
add('mouseSteerGain','Mouse steering sensitivity',1,[.5,.75,1,1.25,1.5,2],['50%','75%','100%','125%','150%','200%'],'A shorter mouse movement gives the same turn at higher sensitivity. Camera sensitivity stays separate.')
for(const [k,l] of [['effects','Sound effects'],['music','Radio volume'],['speech','Dialogue'],['ambience','Ambience'],['proximity','Proximity volume']])slider(k,l,100,0,100,5)
add('output','Output mix','stereo',['headphones','stereo','surround'],['Headphones','Stereo','Surround'],'Surround uses up to six output channels where the device supports them. Stereo on other hardware.')
add('station','Default radio station',0,[0,1,2,3,4,5,6],['Signal Rush','Black Ice','Palm Relay','GP live','Rain room','Bay scanner','Radio off'])
add('mute','Mute all audio',false)
add('height','Camera height',0,[-1,0,1],['Low','Medium','High'])
add('autoCenter','Vehicle auto-center',false,[false,true],['Off','After 2 seconds'],'Off keeps your chosen angle until you move the mouse or press Home.')
add('bob','Head bob and fall motion',true)
slider('vehicleFov','Vehicle chase FOV',48,38,78,2,'°')
slider('cockpitFov','Cockpit FOV',73,53,93,2,'°')
slider('brightness','Brightness',100,65,135,5)
add('radar','Radar','on',['off','on','expanded'],['Off','On','Expanded'])
add('hud','Driving HUD',true)
add('units','Measurement units','metric',['metric','imperial'],['Metric','Imperial'],'Speedometer and live route guidance. Course specifications stay in metric units.')
add('display','Screen mode','window',['window','fullscreen'],['Windowed','Fullscreen'],'Fullscreen requires a browser gesture. Esc also exits browser fullscreen.')
add('aspect','Aspect ratio','auto',['auto','16:9','21:9','4:3'],['Auto','16 : 9','21 : 9','4 : 3'],'Centers the world within your screen. The HUD stays at display resolution.')
add('refresh','Refresh rate cap',0,[0,30,40,60,90,120,144],['Auto','30 Hz','40 Hz','60 Hz','90 Hz','120 Hz','144 Hz'],'Caps the game clock. Physical refresh and VSync are controlled by the browser and display.')
add('outputSize','Output resolution',0,[0,720,900,1080,1440,2160],['Auto','720p','900p','1080p','1440p','2160p'],'Maximum rendering height, limited by the screen, GPU profile and available memory.')
for(const [key,name] of [['textures','Texture quality'],['shader','Shader quality'],['water','Water quality'],['grass','Grass and foliage']])
 add(key,name,2,[0,1,2],['Low','Medium','High'])
for(const [key,name] of [['shadows','Shadow quality'],['reflections','Reflection quality'],['ao','Ambient occlusion'],['tessellation','Road tessellation'],['rayGI','Ray-traced GI'],['rayMirror','Ray-traced reflections']])
 add(key,name,2,[0,1,2],['Off','Medium','High'],key.startsWith('ray')?'Ultra-Ref in Aurora Reach traces nearby proxy geometry. It falls back to raster lighting under load.':'')
add('post','Post FX',true)
add('aa','Anti-aliasing','auto',['auto','off','fxaa','msaa','taa'],['Auto','Off','FXAA','MSAA ×2','TAA'],'TAA needs floating-point buffers. MSAA requires supported multisample render targets. Adaptive fallback uses spatial edge smoothing.')
add('af','Anisotropic filtering',4,[1,2,4,8,16],['Off','2×','4×','8×','16×'],'Applied to surface maps with mipmaps, up to the WebGL device limit.')
slider('population','Population density',56,0,100,1)
slider('distanceScale','Distance scaling',100,50,100,5)
add('longShadows','Long shadows',false)
add('hiShadows','High-resolution shadows',false)
add('stream','High detail at speed',true)
slider('extension','Extended distance',0,0,100,10)
slider('shadowRange','Extended shadow distance',0,0,100,10)
add('autosave','Autosave garage progress',true,[false,true],['Off','On'],'Stops automatic garage profile writes. Settings and competitive records still save. Use Save now for a manual checkpoint.')
add('landing','Landing page','menu',['menu','story','roam','online'],['Main menu','Story · Night runs','Free roam','Online lobby'],'Invites and direct launch links take precedence. Story opens the five chapters of Aurora Reach.')
add('alerts','Phone notifications',true,[false,true],['Off','On'],'Flash the phone icon and show a notification when a GPS destination changes.')
add('voice','Convoy voice chat',false,[false,true],['Off','On'],'Off by default. Direct convoy peers within 65 m can hear you while transmitting. Microphone permission is requested only on a talk key press.')
add('ptt','Push to talk',true,[false,true],['Press to toggle','Hold to talk'],'Press the period key in an active convoy. Release to stop, or tap again in toggle mode. Pause and focus loss always stop the mic.')
export const mapping={
 Comma:'Toggle mouse steering',KeyW:'Accelerate / move forward',KeyS:'Brake / back up',KeyA:'Steer / move left',KeyD:'Steer / move right',Space:'Handbrake / jump',ShiftLeft:'Sprint / boost',KeyX:'Boost',KeyQ:'Downshift / look left',KeyE:'Upshift / look right',KeyB:'Clutch',KeyC:'Camera',KeyF:'Enter / exit vehicle',KeyG:'Garage',KeyV:'Switch driver',KeyY:'Interact',KeyT:'Map / services',KeyJ:'Night runs / jump',KeyK:'Cover',KeyZ:'Quick actions',KeyI:'Photo mode',KeyL:'Replay',KeyH:'Controls',KeyR:'Rear view',KeyM:'Mute',KeyP:'Performance meter',KeyO:'Off-road travel',KeyU:'Subtitles',Digit1:'Radio preset 1',Digit2:'Radio preset 2',Digit3:'Radio preset 3',Digit4:'Radio preset 4',Digit5:'Radio preset 5',Digit6:'Radio preset 6',Digit7:'Radio off',Digit0:'Phone',Digit8:'Navigation',Digit9:'Prism Bridge',Period:'Talk to convoy',KeyN:'Next station',Backspace:'Restart checkpoint',Backquote:'Capture cursor',Home:'Center camera',Slash:'Directory',Tab:'Driver wheel'}
export const sections=[
 ['Gamepad / Controls','mouseSteering mouseSteerGain layout ffb rumbleGain deadzone stickCurve hoverLook carLook look0 look1 look2 look3 invert mouseRamp turnRate arrowStrafe assist transmission abs tcs stm wheel touchLayout touchSide touchGain touchBuzz'],
 ['Keyboard / Mouse',''],
 ['Audio','mute effects music speech ambience radio station output voice'],
 ['Camera','hoverLook mouseSteering mouseSteerGain fov0 fov3 fov1 fov2 vehicleFov cockpitFov height autoCenter bob stable jumpCam camera'],
 ['Display','brightness radar hud crosshair subtitles units scale palette stats'],
 ['Graphics','quality outputSize aspect refresh display syncCap resolution adaptive textures shader shadows reflections water grass post aa af ao tessellation population distanceScale'],
 ['Advanced Graphics','longShadows hiShadows stream extension shadowRange rayGI rayMirror bloom volumetric grade sharpen visor pacing cap windowMode interpolate'],
 ['Saving and Startup','autosave landing bestGhost'],
 ['Notifications','alerts'],
 ['Voice Chat','voice ptt proximity']
].map(([name,keys])=>[name,keys?keys.split(' '):[]])
export const displayKeys=['outputSize','aspect','refresh','display','resolution','quality','aa']
export const entries=new Map(settingsList.map(row=>[row[0],row]))
for(const [k,n] of Object.entries({fov0:'Third-person FOV',fov3:'First-person FOV',carLook:'Driving sensitivity',crosshair:'Crosshair target mode',syncCap:'VSync · match display',quality:'Graphics preset',resolution:'Internal resolution',adaptive:'Dynamic resolution',windowMode:'External scaler mode'}))entries.get(k)[1]=n
export const validKey=k=>/^(Key[A-Z]|Digit[0-9]|Shift(Left|Right)|Arrow(Left|Up|Down|Right)|Space|Comma|Period|Slash|Backquote|Backspace|Home|End|Tab|Semicolon|Quote|Mouse[134]|Bracket(Left|Right)|Equal|Minus)$/.test(k)
export function validateOptions(saved={}){
 const s={...defaults,...saved,bindings:{}}
 for(const [k,,values] of settingsList)if(!values.includes(s[k]))s[k]=defaults[k]
 for(const [k,v] of Object.entries(saved?.bindings||{}))if(validKey(k)&&typeof v==='string'&&validKey(v))s.bindings[k]=v
 return s
}
export function remap(map,action,key){
 if(!validKey(key))return false
 const from=Object.keys(map).find(k=>map[k]===action)||action
 const other=map[key]||key
 map[from]=other;map[key]=action
 for(const k of [from,key])if(map[k]===k)delete map[k]
 return true
}
export function memoryEstimate(s,w,h,ratio,limited=false,textures=0,geos=0){
 const a=s.aspect==='auto'?w/h:s.aspect.split(':').reduce((x,y)=>x/y)
 const y=Math.min(h,w/a)
 const scale=Math.min(ratio,2,(s.outputSize||2160)/y,(limited?2048:3840)/(y*a))
 const pixels=y*y*a*scale*scale/1048576,render=pixels*s.resolution**2
 const temporal=['auto','taa'].includes(s.aa)&&!limited&&!['eco','mp'].includes(s.quality)
 const surfaces=12*render+(s.aa==='msaa'?24*render:0)+pixels*(temporal?32:8)
 const light=(s.shadows?(s.hiShadows?11:3)*s.shadows:0)+s.reflections*1.5+(temporal&&s.quality==='showcase'&&s.rayGI+s.rayMirror>0?render*.5:0)
 const assets=46+Math.max(16,textures)*[.32,.78,1.45][s.textures]+Math.max(30,geos)*.063+s.population*.33+18*s.grass+10*s.tessellation+36*(s.distanceScale+s.extension*.1)/100
 const used=Math.ceil(surfaces+light+assets),budget=limited?384:768
 return {used,budget,level:used>budget?'over':used>=budget*.8?'near':'safe',width:Math.round(a*y*scale),height:Math.round(y*scale)}
}

export function physical(bindings,key){
 const k=Object.keys(bindings||{}).find(v=>bindings[v]===key)||key
 return ({Comma:',',Mouse1:'M3',Mouse3:'M4',Mouse4:'M5',Period:'.',Backquote:'`',Slash:'/'}[k]||k.replace(/^Key|^Digit/,''))
}
