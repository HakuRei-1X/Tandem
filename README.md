# Tandem

One window for Codex, Claude Code and local models on Windows. Put any of them in the same chat, or let one plan, others build and another check the work.

## Install

Download **TandemSetup.exe** from [Releases](https://github.com/HakuRei-1X/Tandem/releases/latest) and run it. Windows may warn that the app is unrecognised, because it is not code-signed.

You need Windows 10 or 11 (x64) and Microsoft Edge WebView2, which Windows 11 already has.

The first time you open Tandem, a welcome screen finds what you already have and helps you install or connect the rest. Open it again from your profile menu: **Set up Tandem**.

- Codex and Claude: use your own ChatGPT and Claude accounts. Tandem can open their official installers and sign-in for you.
- Other AIs: open **Connect an AI** and use your own API key. Keys are encrypted for your Windows account and stay on your PC.
- Local models: run them in Tandem, or connect an OpenAI-compatible server.
- OpenCode: if it is installed, its models show up in the model list. Its free ones need no key.
- GitHub (optional): install the [GitHub CLI](https://cli.github.com) to push from Tandem and use your GitHub picture.

## Updates

The app was called Orbitry from version 1.4.1 to 1.6.2. Version 1.7.0 brings back the name Tandem. Run **TandemSetup.exe** to update in place and keep your chats and settings.

Tandem looks for new releases here and shows a note when there is one. It never updates by itself: nothing downloads or installs until you click and agree. It only accepts releases published by HakuRei-1X, and checks the download against the fingerprint GitHub publishes. Chats and settings are kept.

## About Claude’s Thinking box

The Thinking box in a Claude chat shows a **summary**, not Claude’s raw thinking. Tandem asks Claude Code for the summary. Anthropic says [a different model writes it](https://platform.claude.com/docs/en/build-with-claude/thinking/faq) and that no display setting returns the raw thinking.

The summary can still mention your files and plans, and it is saved with the chat on your PC. Check it before you share a chat or a screenshot.

## Build it yourself

You need Node.js, Rust and the .NET Framework 4 compiler that comes with Windows.

```powershell
powershell -ExecutionPolicy Bypass -File MakePrivate.ps1
```

The installer appears in `PrivateSetup\<time>\TandemSetup.exe`.

## Credits

Tandem runs these tools and does not include them. They belong to their authors.

- [Oh My Pi (omp)](https://github.com/can1357/oh-my-pi) by Can Bölük, Mario Zechner and Stencil Labs (MIT): gives local and connected models their tools for files and commands.
- [OpenCode](https://github.com/anomalyco/opencode) (MIT): runs the OpenCode models.
- Codex by OpenAI and Claude Code by Anthropic: run the Codex and Claude chats.
- [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT): the AI logos, included in Tandem.

## License

Tandem is open source under the [Apache License 2.0](LICENSE). You can use, change, share and sell it, but you must credit the author: keep the license and the [NOTICE](NOTICE) file, which names **HakuRei-1X** and links here, in every copy and in anything you build from it.

Parts made by others keep their own licenses, listed in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
