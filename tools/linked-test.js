// The public-contract suite also runs without Node on macOS via JavaScriptCore.
const {spawnSync}=require('child_process');
const result=spawnSync('python3',[require('path').join(__dirname,'linked-contract-test.py')],{stdio:'inherit'});
process.exit(result.status??1);
