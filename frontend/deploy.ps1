Set-Location "D:\Davit\UFAR\4_COURSE\Project S3\frontend"
npm run build
$static = "D:\Davit\UFAR\4_COURSE\Project S3\rbac-system\src\main\resources\static"
Remove-Item "$static\*" -Recurse -Force
Copy-Item ".\dist\*" "$static\" -Recurse
