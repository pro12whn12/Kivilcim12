const fs=require('fs'),p='android/app/src/main/AndroidManifest.xml';
let m=fs.readFileSync(p,'utf8');
const perms=['RECORD_AUDIO','MODIFY_AUDIO_SETTINGS','CAMERA','POST_NOTIFICATIONS','SCHEDULE_EXACT_ALARM','RECEIVE_BOOT_COMPLETED','VIBRATE'];
const add=perms.filter(x=>!m.includes('android.permission.'+x)).map(x=>`    <uses-permission android:name="android.permission.${x}" />\n`).join('')+'    <uses-feature android:name="android.hardware.camera" android:required="false" />\n    <uses-feature android:name="android.hardware.microphone" android:required="false" />\n';
if(!m.includes('<application'))throw new Error('AndroidManifest.xml beklenen biçimde değil');
m=m.replace('<application',add+'    <application');
if(!m.includes('screenOrientation'))m=m.replace('<activity','<activity android:screenOrientation="portrait"');
fs.writeFileSync(p,m);console.log('AndroidManifest.xml güncellendi');
