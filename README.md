# Tandem

One window for Codex, Claude Code and local models on Windows. Put any of them in the same chat, or let one plan, others build and another check the work.

![Tandem's Home: a moving wall of hexagons, one for each AI, then a wallpaper in its place](docs/home.gif)

> [!WARNING]
> **Most of the models are not tested.** I don't have subscriptions for them, so some may not work as they should. If one doesn't, please [open an issue](https://github.com/HakuRei-1X/Tandem/issues).
>
> If you like Tandem, you can support it on Ko-fi: **https://ko-fi.com/slvhakurei**

## Install

Download **TandemSetup.exe** from [Releases](https://github.com/HakuRei-1X/Tandem/releases/latest) and run it. Windows may warn that the app is unrecognised, because it is not code-signed.

You need Windows 10 or 11 (x64) and Microsoft Edge WebView2, which Windows 11 already has.

The first time you open Tandem, a welcome screen finds what you already have and helps you install or connect the rest. Open it again from your profile menu: **Set up Tandem**.

- Codex and Claude: use your own ChatGPT and Claude accounts. Tandem can open their official installers and sign-in for you.
- Other AIs: open **Connect an AI** and use your own API key. Keys are encrypted for your Windows account and stay on your PC.
- Local models: run them in Tandem, or connect an OpenAI-compatible server.
- Antigravity: uses your Google account through Google's own program (`agy`), also on the free plan. Set it up in **Connect an AI**.
- OpenCode: if it is installed, its models show up in the model list. Its free ones need no key.
- Your chats: in `Documents\Tandem chats`, apart from the program. A backup is made once a day in `Documents\Tandem backups` when something changed.
- Phone (optional, off until you turn it on): **Tools & settings > Phone** pairs a phone on your own network.
- GitHub (optional): install the [GitHub CLI](https://cli.github.com) to push from Tandem and use your GitHub picture.

## Short tutorials

The chats and replies below are samples.

### Start a chat

Choose **New chat**, choose a model, then type and send. **Work** on the right shows each step.

![Choosing a model and sending a message](docs/chat.gif)

### Build a team

Each box is one AI with one job. Drag from the dot on a box to the box that comes next, type a goal and choose **Run**. Boxes under each other work at the same time.

![Connecting two boxes, then running the team](docs/team.gif)

### Make it yours

Open your profile, then **Wallpaper and cursor** to choose a picture, and **Accent and colors** for the color.

![Choosing a wallpaper and an accent color](docs/yours.gif)

<sub>Wallpapers belong to their creators and are not included with Tandem. From the Steam Workshop: [chainsaw man reze](https://steamcommunity.com/sharedfiles/filedetails/?id=2636878454), [Cyberpunk: Edgerunner-Lucy](https://steamcommunity.com/sharedfiles/filedetails/?id=3521337568), [DECO*27 - Monitoring](https://steamcommunity.com/sharedfiles/filedetails/?id=3616138376), [Rainy Road](https://steamcommunity.com/sharedfiles/filedetails/?id=898341452). Deep Space comes with Wallpaper Engine.</sub>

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
- Antigravity by Google (`agy`): runs the Antigravity chats, unchanged and with your own sign-in.
- Codex by OpenAI and Claude Code by Anthropic: run the Codex and Claude chats.
- [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT): the AI logos, included in Tandem.

## License

Tandem is open source under the [Apache License 2.0](LICENSE). You can use, change, share and sell it, but you must credit the author: keep the license and the [NOTICE](NOTICE) file, which names **HakuRei-1X** and links here, in every copy and in anything you build from it.

Parts made by others keep their own licenses, listed in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
