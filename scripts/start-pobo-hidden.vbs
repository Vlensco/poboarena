Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "D:\pobo-arena"
WshShell.Run """C:\Program Files\nodejs\node.exe"" ""D:\pobo-arena\scripts\pobo-autostart.mjs""", 0, False
