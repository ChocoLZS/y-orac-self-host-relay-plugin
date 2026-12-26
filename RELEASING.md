# 发布流程

> 每次测试结束后，先向仓库所有者汇报改动、测试结果和未验证项。只有在所有者明确同意本次发版后，才可以推送版本标签、触发发布工作流或创建 Release。以往版本的授权不适用于新版本。

插件与中继服务独立发版。插件仓库只提交 TypeScript 源码、面板、文档与开发工具。

1. 从最新 main 创建发布提交。修改 orca-plugin.json 的 version，保留与 GitHub 仓库所有者一致的 publisher。运行 npm ci、orca plugin types .、npm run typecheck、npm test、npm run build 和 orca plugin validate .。
2. 新建 releases/vX.Y.Z.md，写明变化、升级要求、兼容性和已知限制。确认暂存区没有凭据、运行时配置和构建产物。
3. 替换示例版本并执行以下命令。仓库需要允许 GitHub Actions 运行，并允许发布任务使用内置 GITHUB_TOKEN 写入 Release。

~~~sh
git add orca-plugin.json releases/v1.0.1.md
git commit -m "Release v1.0.1"
git push origin main
git tag -a v1.0.1 -m "Release v1.0.1"
git push origin v1.0.1
gh run list --workflow release.yml
~~~

工作流在标签版本和说明文件校验通过后，使用 gh release create 创建 Release，上传插件 ZIP和 SHA256SUMS。普通分支和 PR 不会发布。检查构建日志和下载结果。

~~~sh
gh release view v1.0.1
gh release download v1.0.1 --dir verify-v1.0.1
cd verify-v1.0.1
sha256sum -c SHA256SUMS
~~~

临时故障可对原工作流执行 gh run rerun RUN_ID --failed。若需改代码，发布新版本。已发布标签保持不变。保留 orca-plugin 主题。社区目录同步由 Orca 独立处理。