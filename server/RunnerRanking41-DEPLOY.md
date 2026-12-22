# Campus Rush R41 ranking server deployment

Add RunnerRanking41.gs to the current live Apps Script project as a new file. DO NOT replace the deployed Code.gs with this repository copy; the live raid/wave logic may be newer.

Insert the following into current doGet(e) after db is available and before UNKNOWN_ACTION:
`if(p.action==='runner_board')return json_(runnerBoard41_(db,p));`

Insert into current doPost(e) immediately after the existing authenticated user/token check, inside the current ScriptLock:
`if(b.action==='runner_start'||b.action==='runner_submit'){if(!user)return json_(fail_('NOT_REGISTERED'));return json_(runnerAction41_(db,b));}`

Retain the existing deployment URL by editing the existing Web app deployment and selecting a new version. Confirm GET ?action=runner_board returns {ok:true,version:1,ranking:[]} (or existing records). Runner sheets are created lazily. No existing wave, raid, user, or reward sheets are modified. Do not run reset/setupRanking. Current server leaderboard validation bounds the submitted score and checks authenticated attempt identity; it is not a server-authoritative replay validation.
