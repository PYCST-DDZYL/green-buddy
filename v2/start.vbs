' Starts 绿色小人 (no console window). Uses the Electron that DA already downloaded.
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName) & "\app"
exe = "D:\Download\Github project\wobble-buddy\app\node_modules\electron\dist\electron.exe"
If Not fso.FileExists(exe) Then
  MsgBox "Electron not found: " & exe
  WScript.Quit 1
End If
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = dir
sh.Run """" & exe & """ """ & dir & """ --summon", 0, False
