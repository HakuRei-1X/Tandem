// Claude Code asks here before every tool call. If this cannot tell, the answer is no.
import {closedCall} from './private.mjs';
let s='';for await(const d of process.stdin)s+=d;
// Claude Code names the folder it was started in. j.cwd moves with every cd.
let why;try{const j=JSON.parse(s),shared=process.argv[2]?JSON.parse(Buffer.from(process.argv[2],'base64url')):[];why=closedCall(String(j.tool_name||''),j.tool_input,{cwd:j.cwd||'',root:process.env.CLAUDE_PROJECT_DIR||j.cwd||'',shared})}catch{why='The privacy check failed, so this was not run.'}
if(why)console.log(JSON.stringify({hookSpecificOutput:{hookEventName:'PreToolUse',permissionDecision:'deny',permissionDecisionReason:why}}));
