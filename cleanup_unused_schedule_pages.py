#!/usr/bin/env python3
"""Preview or remove only unused scheduling source files from the reviewed upload."""
import argparse, hashlib, re, sys, zipfile
from datetime import datetime
from pathlib import Path

REMOVED = {'src/pages/HR/Management/Schedules/Overview/ScheduleDayPatterns.tsx': '056a5aa32e547c92549f57523bdc8057d1c6332d10e791ba0779ce38bb63b7ae', 'src/pages/HR/Management/Schedules/Schedule/SchedulePage.module.css': 'eb3944ca2e7be91badc583229afae642aabd1eeb07945189a9e440b72c00ec6a', 'src/pages/HR/Management/Schedules/Schedule/SchedulePage.tsx': '4c8d1c98a396e54813ee8982b3bdc8be4a8e0bf22fbb054fd7b8268af0b79207', 'src/pages/HR/Management/Schedules/Schedule/ScheduleSmItem.module.css': '25de813ec50339cfc314d51d2d9b0ddeecbfadc834ca4a57ac4d4f1fb64fd20d', 'src/pages/HR/Management/Schedules/Schedule/ScheduleSmItem.tsx': 'bbbf25cafb178a8fbdfb585717893cc8a6337b7e04365e5b98572fc4143b9fa0', 'src/pages/HR/Management/Schedules/Schedule/SingleSchedule.tsx': '3f58957a0338043919a4fabd78e0a49b5dfa0b0006fe79a2fd805a5dd5bfe738', 'src/pages/HR/Management/Schedules/ScheduleAssignment/ScheduleAssignmentPage.module.css': '356d997f6cf1abb7fa03ac95cc7ad119b98c900525f1b45f40a4c8b6e2fcac2f', 'src/pages/HR/Management/Schedules/ScheduleAssignment/ScheduleAssignmentPage.tsx': 'ecc1171353ec8930e572dfd74d5d0dd22a0a6c04262abdd45919d45b6e4f6560', 'src/pages/HR/Management/Schedules/ScheduleAssignment/ScheduleAssignmentSmItem.module.css': '643a731c1444deeba3df603f51729bbc530085c8bcd8cca264549af2a6204d0f', 'src/pages/HR/Management/Schedules/ScheduleAssignment/ScheduleAssignmentSmItem.tsx': 'c6ae8c1ad7e20ddae267a0e9b9a4505b7d3f7bd2b296d6809abd032e62d3adcc', 'src/pages/HR/Management/Schedules/ScheduleAssignment/SingleScheduleAssignment.module.css': '331bb8fe9987b4f68ec22c1f5aff2354acc70089a832aef8c19308083c5f492e', 'src/pages/HR/Management/Schedules/ScheduleAssignment/SingleScheduleAssignment.tsx': '05bc75854323963c70e3b0c7dbe302c8d54a7152db79647dde31d258ae9a4457', 'src/pages/HR/Management/Schedules/ScheduleItem/ScheduleItemPage.module.css': '356d997f6cf1abb7fa03ac95cc7ad119b98c900525f1b45f40a4c8b6e2fcac2f', 'src/pages/HR/Management/Schedules/ScheduleItem/ScheduleItemPage.tsx': '5f03d9c714c207c1d5c19eddaa8968a2136e9608092305f3b6db737b2ba7e035', 'src/pages/HR/Management/Schedules/ScheduleItem/ScheduleItemSmItem.module.css': '32a6ddb2309a37df7aedeb0e4757a8d5d16ab7db4630be497181fcd770710bdb', 'src/pages/HR/Management/Schedules/ScheduleItem/ScheduleItemSmItem.tsx': 'a7b61a8c827c8c93f12a4fd3cb374adb716d4a6e609858b4ff8e2d102c8b8f44', 'src/pages/HR/Management/Schedules/ScheduleItem/SingleScheduleItem.module.css': '331bb8fe9987b4f68ec22c1f5aff2354acc70089a832aef8c19308083c5f492e', 'src/pages/HR/Management/Schedules/ScheduleItem/SingleScheduleItem.tsx': 'd1a794f2f81e9fbc11f46a24560b46f97f821c1e3883b408edb10432cf363b88', 'src/pages/HR/Management/Schedules/ScheduleOverride/ScheduleOverridePage.module.css': '356d997f6cf1abb7fa03ac95cc7ad119b98c900525f1b45f40a4c8b6e2fcac2f', 'src/pages/HR/Management/Schedules/ScheduleOverride/ScheduleOverridePage.tsx': 'da978ac924d370555c71322e80218f3f2a7901022e96aac3bda98484cfad122e', 'src/pages/HR/Management/Schedules/ScheduleOverride/ScheduleOverrideSmItem.module.css': '31db3682e1cc3d6f704f03be4b771dd916f8dc40880f8dabe742d1c6992131ac', 'src/pages/HR/Management/Schedules/ScheduleOverride/ScheduleOverrideSmItem.tsx': '2a451e409ae725a39839554b50adecc730211161e8c7ee60a3e5e9b5734d3dc8', 'src/pages/HR/Management/Schedules/ScheduleOverride/SingleScheduleOverride.module.css': '331bb8fe9987b4f68ec22c1f5aff2354acc70089a832aef8c19308083c5f492e', 'src/pages/HR/Management/Schedules/ScheduleOverride/SingleScheduleOverride.tsx': '756f8f2729435dca576e6a6cf331347f71e32cb3443f91eb05bafdf7d180b784', 'src/pages/HR/Management/Schedules/SchedulePanelHeader.module.css': '08f891177f60fa71888e0c5793e238063b74ad608c47e6b5c88c677472ef5c71', 'src/pages/HR/Management/Schedules/SchedulePanelHeader.tsx': 'f36dd720eb199aac9ef8973dc98e3ef01d9516fdb9317f2b774d643c13e34c92', 'src/pages/Organization/Management/Schedules/Schedule/SchedulePage.module.css': '5536af7b936d51270d7347a9843033188b7ca8fee122965d7bc4f0cce34b8819', 'src/pages/Organization/Management/Schedules/Schedule/SchedulePage.tsx': '49ab5ecfc6061da5fdfe7bd9bd2d1c24220f7055a90f5a9fb62bbc96cfdc4f00', 'src/pages/Organization/Management/Schedules/Schedule/SingleSchedule.module.css': 'ff2ba71686231f369a4823b2d21cb9b5d544c82891e5f8918cd9c940249c9168', 'src/pages/Organization/Management/Schedules/Schedule/SingleSchedule.tsx': '5200d3281b893daeaf3418b8d359e5ac782d48c2427bd90869482468e6840b2f', 'src/pages/Organization/Management/Schedules/ScheduleAssignment/ScheduleAssignmentPage.module.css': '5536af7b936d51270d7347a9843033188b7ca8fee122965d7bc4f0cce34b8819', 'src/pages/Organization/Management/Schedules/ScheduleAssignment/ScheduleAssignmentPage.tsx': '07a452873b78ee2f5c1ff5c97e6b6de639a153aa8d78914a90fd93b29299672c', 'src/pages/Organization/Management/Schedules/ScheduleAssignment/SingleScheduleAssignment.module.css': 'ff2ba71686231f369a4823b2d21cb9b5d544c82891e5f8918cd9c940249c9168', 'src/pages/Organization/Management/Schedules/ScheduleAssignment/SingleScheduleAssignment.tsx': '623c4ca749e7e0b578c1bcfe91032a83de2dcf0061c49a7b1a777e57742d7ecb', 'src/pages/Organization/Management/Schedules/ScheduleItem/ScheduleItemPage.module.css': '5536af7b936d51270d7347a9843033188b7ca8fee122965d7bc4f0cce34b8819', 'src/pages/Organization/Management/Schedules/ScheduleItem/ScheduleItemPage.tsx': '6de4bf0ba3650ccf101e036ab5c934f107f08ef46825811cd7267687bf7492db', 'src/pages/Organization/Management/Schedules/ScheduleItem/SingleScheduleItem.module.css': 'ff2ba71686231f369a4823b2d21cb9b5d544c82891e5f8918cd9c940249c9168', 'src/pages/Organization/Management/Schedules/ScheduleItem/SingleScheduleItem.tsx': 'c3328b8a5d3eedcf8fa1eb736b76f4f646ba7b5aaa96c85ec4116926541edd6b', 'src/pages/Organization/Management/Schedules/ScheduleOverride/ScheduleOverridePage.module.css': '5536af7b936d51270d7347a9843033188b7ca8fee122965d7bc4f0cce34b8819', 'src/pages/Organization/Management/Schedules/ScheduleOverride/ScheduleOverridePage.tsx': '570df5b0929af01654fa0cf0e2b24ba06c46412869d705aa8069c8953178dcfb', 'src/pages/Organization/Management/Schedules/ScheduleOverride/SingleScheduleOverride.module.css': 'ff2ba71686231f369a4823b2d21cb9b5d544c82891e5f8918cd9c940249c9168', 'src/pages/Organization/Management/Schedules/ScheduleOverride/SingleScheduleOverride.tsx': 'e186eea99c5c265d92cb8716f839725b0883dd66cd2e81738c69348057b5d0a0'}
REQUIRED = {'src/pages/HR/Management/Schedules/Schedule/PlanningPage.tsx': '45542b34e9cd678b3f09d655530e012b5e440b5d70220f17e9bb1efd4c9409a2', 'src/pages/HR/Management/Schedules/Schedule/PlanningPage.module.css': '4c4b32d761d59f55f537b2c80b2642872c8d399da70a52efe8b1873b9ae8449d', 'src/pages/HR/Management/Schedules/Schedule/PlanEditor.tsx': '9d245493ef03e64e6e1a464a138b0cfc4639dadd2e241018e1f6f01afa60be54', 'src/pages/HR/Management/Schedules/Schedule/SinglePlanningPage.tsx': 'db90d3df4fdf6844a2b99bbf398a102f8f93be10c1d1b771b586d456ff1b47b5', 'src/pages/HR/Management/Schedules/Schedule/PlanningDetailDialog.tsx': '1956189f5dd6c9b92387f714c0cc84647c30be52376ca955be78262ee399fbc1', 'src/pages/HR/Management/Schedules/Schedule/PlanningDetailDialog.module.css': 'e16a1d9246984bd7625f51945bf8694f2b7dfc2e58bccf40d650573e4bde518f', 'src/pages/HR/Management/Schedules/Schedule/planning.types.ts': '82b93d49104b31af05cd24b9ab88728ab5f34c795d769b506271af8c7270d24f'}

def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply',action='store_true',help='Back up and remove verified unused files')
    args=parser.parse_args()
    root=Path(__file__).resolve().parent
    src=root/'src'
    if not src.is_dir(): sys.exit('Run this script from the frontend project.')
    for name,expected in REQUIRED.items():
        p=root/name
        if not p.is_file() or digest(p)!=expected: sys.exit(f'Apply the matching frontend ZIP first (or review local changes): {name}')
    targets={ (root/name).resolve():name for name in REMOVED if (root/name).is_file() }
    if not targets: print('Cleanup already complete.'); return
    for p,name in targets.items():
        if p != root/name or digest(p)!=REMOVED[name]: sys.exit(f'Cleanup stopped: local file differs from the reviewed source: {name}')
    # Conservative recheck of relative and @/ module references, including CSS imports.
    pattern=re.compile(r"[\"']((?:@/|\.{1,2}/)[^\"'\n]+)[\"']")
    extensions=('', '.ts','.tsx','.js','.jsx','.css','/index.ts','/index.tsx')
    for p in src.rglob('*'):
        if not p.is_file() or p.suffix not in ('.ts','.tsx','.js','.jsx','.css') or p.resolve() in targets: continue
        text=p.read_text(encoding='utf-8',errors='replace')
        if 'import.meta.glob' in text and 'Schedules' in text: sys.exit(f'Cleanup stopped: review dynamic scheduling imports in {p.relative_to(root)}')
        for spec in pattern.findall(text):
            dest=(src/spec[2:]) if spec.startswith('@/') else (p.parent/spec)
            for ext in extensions:
                if Path(str(dest)+ext).resolve() in targets: sys.exit(f'Cleanup stopped: {p.relative_to(root)} still references {spec}')
    for name in sorted(targets.values()): print('REMOVE',name)
    print(f'{len(targets)} unused source files. '+('Applying cleanup.' if args.apply else 'Preview only. Run again with --apply.'))
    if not args.apply: return
    backup=root.parent/('ess-unused-scheduling-backup-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f')+'.zip')
    with zipfile.ZipFile(backup,'x',zipfile.ZIP_DEFLATED) as z:
        for p,name in targets.items(): z.write(p,name)
    with zipfile.ZipFile(backup) as z:
        if z.testzip(): sys.exit('Backup verification failed; no files removed.')
    for p in targets: p.unlink()
    dirs={parent for p in targets for parent in p.parents if parent.is_relative_to(src) and parent!=src and 'Schedules' in parent.parts}
    for d in sorted(dirs,key=lambda p:len(p.parts),reverse=True):
        # Remove only empty folders (macOS Finder metadata is left alone).
        try:d.rmdir()
        except OSError:pass
    print('Cleanup complete. Recovery archive:',backup)

if __name__=='__main__': main()
