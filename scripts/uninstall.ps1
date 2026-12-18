$ErrorActionPreference = 'Stop'
$task = Get-ScheduledTask -TaskName 'vOS.LocalDashboard'
if ($task.Actions.Arguments -ne ('"' + $PSScriptRoot + '\serve.mjs"')) { throw 'The registered task belongs to another folder.' }
Stop-ScheduledTask -InputObject $task
Unregister-ScheduledTask -InputObject $task -Confirm:$false
