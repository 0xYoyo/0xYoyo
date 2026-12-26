"""Writes repos.json: every public repo I own, newest first. Leaves out forks, test repos and this one."""
import json,sys
SKIP={'0xYoyo','git_test','git-playground','backtrack-test'}
rs=[r for r in json.load(sys.stdin) if not r['private'] and not r['fork'] and r['name'] not in SKIP]
rs.sort(key=lambda r:r['created_at'],reverse=True)
names=[r['name'].replace('-0xYoyo','').replace('-0xyoyo','').replace('-fcc','') for r in rs]
assert len(names)>20,'the list looks wrong, leaving the city alone'
json.dump(names,open('repos.json','w'),indent=0)
