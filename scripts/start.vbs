' Liuguang launcher for Windows
' Double-click to start the panel without a console window.
Option Explicit

Dim fso, shell, base, exe
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

' script lives in <repo>\scripts, app files are one level up
base = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
shell.CurrentDirectory = base

exe = base & "\node_modules\electron\dist\electron.exe"

If Not fso.FileExists(exe) Then
  MsgBox "Electron runtime not found." & vbCrLf & vbCrLf & _
         "Please run scripts\install.bat first.", 16, "Liuguang"
  WScript.Quit
End If

shell.Run """" & exe & """ """ & base & """", 0, False
