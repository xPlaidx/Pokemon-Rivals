"""Sign and cleanly package the explicitly requested build 11, retaining existing saves."""
from pathlib import Path
import subprocess, plistlib, shutil, tempfile, hashlib, fnmatch, json, datetime, zipfile, sys
root=Path(__file__).resolve().parent.parent
out=Path(sys.argv[1]).resolve();out.mkdir(parents=True,exist_ok=True)
source=(root/'../../work/Rivals-build11-final.xcarchive/Products/Applications/App.app').resolve()
stage=Path(tempfile.mkdtemp(prefix='rivals-build11-',dir='/private/tmp'))
app=stage/'Payload/Rivals.app';app.parent.mkdir()
shutil.copytree(source,app,copy_function=shutil.copy,symlinks=True,ignore=shutil.ignore_patterns('._*','.DS_Store','__MACOSX'))
info=plistlib.loads((app/'Info.plist').read_bytes())
assert info['CFBundleIdentifier']=='dev.rivals.prototype' and info['CFBundleVersion']=='11'
with zipfile.ZipFile(root/'../../../continuation/outputs/Rivals-iPhone-build-5-fixed.ipa') as z:
 (app/'embedded.mobileprovision').write_bytes(z.read('Payload/Rivals.app/embedded.mobileprovision'))
prov=plistlib.loads(subprocess.check_output(['security','cms','-D','-i',str(app/'embedded.mobileprovision')]))
identity='4BDF4D46E91A438FF79AE91519C9F11672A6E656'
assert identity in [hashlib.sha1(c).hexdigest().upper() for c in prov['DeveloperCertificates']]
assert prov['ExpirationDate']>datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
assert prov['ProvisionedDevices'] and prov['Entitlements']['get-task-allow']
assert prov['TeamIdentifier']==['YJPE549SGN']
assert fnmatch.fnmatch('YJPE549SGN.'+info['CFBundleIdentifier'],prov['Entitlements']['application-identifier'])
ent={'application-identifier':'YJPE549SGN.'+info['CFBundleIdentifier'],'com.apple.developer.team-identifier':'YJPE549SGN','get-task-allow':True}
entfile=stage/'entitlements.plist';entfile.write_bytes(plistlib.dumps(ent))
for framework in (app/'Frameworks').glob('*.framework'):
 subprocess.run(['codesign','--force','--sign',identity,'--generate-entitlement-der',str(framework)],check=True)
subprocess.run(['codesign','--force','--sign',identity,'--entitlements',str(entfile),'--generate-entitlement-der',str(app)],check=True)
subprocess.run(['codesign','--verify','--deep','--strict',str(app)],check=True)
actual=plistlib.loads(subprocess.check_output(['codesign','-d','--entitlements',':-',str(app)],stderr=subprocess.DEVNULL));assert actual==ent
frontend=0
for f in (root/'dist').rglob('*'):
 if f.is_file() and f.name!='.DS_Store':
  assert (app/'public'/f.relative_to(root/'dist')).read_bytes()==f.read_bytes(),str(f)
  frontend+=1
assert 'server' not in json.loads((app/'capacitor.config.json').read_text())
ipa=out/'Rivals-iPhone-build-11.ipa'
with zipfile.ZipFile(ipa,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for f in sorted(app.rglob('*')):
  if f.is_file():
   assert not f.is_symlink()
   assert not any(p.startswith('._') or p in {'.DS_Store','__MACOSX'} for p in f.relative_to(stage).parts)
   z.write(f,f.relative_to(stage))
with zipfile.ZipFile(ipa) as z:
 assert z.testzip() is None
 assert {tuple(Path(n).parts[:2]) for n in z.namelist()}=={('Payload','Rivals.app')}
check=Path(tempfile.mkdtemp(prefix='rivals-build11-check-',dir='/private/tmp'))
subprocess.run(['ditto','-x','-k',str(ipa),str(check)],check=True)
extracted=check/'Payload/Rivals.app'
subprocess.run(['codesign','--verify','--deep','--strict',str(extracted)],check=True)
for f in app.rglob('*'):
 if f.is_file():assert (extracted/f.relative_to(app)).read_bytes()==f.read_bytes()
arch=subprocess.check_output(['lipo','-archs',str(extracted/info['CFBundleExecutable'])],text=True).strip();assert arch=='arm64'
summary={'bundle':info['CFBundleIdentifier'],'version':info['CFBundleShortVersionString'],'build':'11','architecture':arch,'frontendFilesVerified':frontend,'provisionedDeviceCount':len(prov['ProvisionedDevices']),'profileExpires':prov['ExpirationDate'].isoformat(),'bytes':ipa.stat().st_size,'sha256':hashlib.sha256(ipa.read_bytes()).hexdigest(),'signature':'deep/strict verified before and after independent IPA extraction','structure':'one Payload/Rivals.app root; no AppleDouble or macOS metadata','distribution':'development; existing registered device only','physicalInstallVerified':False}
(out/'Rivals-iPhone-build-11.json').write_text(json.dumps(summary,indent=2)+'\n')
print(json.dumps(summary,indent=2))
