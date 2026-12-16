' Starts SM (绿色小人) with no console window; any arguments (--claude-pid=..., --session=...) are passed on. Uses the Electron that DA already downloaded.
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName) & "\app"
exe = "D:\Download\Github project\wobble-buddy\app\node_modules\electron\dist\electron.exe"
If Not fso.FileExists(exe) Then
  MsgBox "Electron not found: " & exe
  WScript.Quit 1
End If
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = dir
args = ""
For Each a In WScript.Arguments
  args = args & " """ & a & """"
Next
sh.Run """" & exe & """ """ & dir & """ --summon" & args, 0, False
