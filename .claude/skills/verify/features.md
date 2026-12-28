# Desktop app features

What the desktop app does now, how to reach each feature, and what shows that it works. Commands are `pnpm verify` commands; see the `desktop-app-verification` Skill. Add an entry in the PR that adds the feature, after driving it. Do not list features that are only planned.

## Setup screen

Shown on the first start and after signing out of Quri. One step at a time; learning-app opens by itself when both are done.

- **Sign in to Quri**: click `#quri-login`, then `approve quri`. Works when the code appears first and the AI step then replaces the sign-in step.
- **Connect ChatGPT**: click `#chatgpt-login`, then `approve chatgpt`. Works when learning-app opens. After `deny chatgpt`, an error appears and the button can be pressed again.
- **Connect with an OpenAI API key**: click `#select-api_key`, fill `#api-key` with any stand-in text, and click `#api-key-connect`. Works when learning-app opens and a question is answered, also after a restart. `sk-verify-invalid` and `sk-verify-no-credit` each show their own reason next to the input, and nothing is saved.
- **Read what is sent to the AI**: open 「AIに送られるもの」 in the AI step or in the settings. Clicking 「OpenAIの公式の説明」 works when `.verify/app.log` gets an `[opened]` line with the `help.openai.com` URL and the screen stays.
- **Skip setup when it is done**: `stop`, then `start` without `--fresh`. Works when learning-app opens without the setup screen and no file under `.verify` contains the tokens. Without an OS key (remove the `setUsePlainTextEncryption` line in `verify/hooks/main.cjs`), the setup screen says that connecting again is needed after a restart and waits for 「Quriを開く」, and no `chatgpt-credentials.bin` is left.
- **Recover when the backend dies**: on the setup or settings screen, `pkill -9 -f "bin/quri-desktop-backend serve"`, then `eval 'location.reload()'`. Works when the screen appears again. While the backend cannot start, an error and 「もう一度試す」 appear instead, and the button works once it can.

## Settings screen

Click the user name at the bottom of the sidebar, then 「設定」 in the menu. It is laid over learning-app and has four sections.

- **Open and close**: works when `#close-settings`, `press Escape`, and a click outside the panel each return to the same place in learning-app. Opened while an answer is arriving, the answer is complete after closing. Closed and reopened while a ChatGPT sign-in is waiting, the URL is still shown and the result appears.
- **Change the AI connection**: in 「AIへの接続」, use the way that is not marked 「使用中」. Works when 「使用中」 moves to it, only its `.bin` file is left in `.verify/data/electron`, and the next question uses it without a restart. With `sk-verify-invalid`, the reason appears and the current connection still answers. When the old `.bin` file could not be deleted, `#ai-delete-leftover` is shown, keeps the current connection, and disappears once the file is gone.
- **Reconnect after the AI connection is lost**: `openai revoked`, then ask a question. Works when the settings screen opens by itself, says that the ChatGPT sign-in or the API key is no longer valid, and connecting again lets the next question be answered. With `openai unavailable` and `openai usage-limit`, the chat shows an error, stays open, and answers again after `openai normal`. With `usage-limit`, the error names the ChatGPT plan's limit when connected with ChatGPT; with an API key it does not mention the plan. After `openai expired`, a question is answered once the token is refreshed; when `eval 'location.reload()'` interrupts the refresh, the next question opens the settings screen in the same way. `stop` cannot show this, because the stand-in forgets which refresh tokens were used.
- **Choose local folders**: in 「手元のフォルダ」, click `#add-folder` and pick a folder in the OS dialog. Works when the folder path appears in `#folder-list` and disappears after 「外す」. In the chat, the AI can then list and read the PDF, PowerPoint, and text files in it, and nothing outside it.
- **Change the language and appearance**: in 「表示」. Works when learning-app changes at once and keeps the choice after a restart (the language is saved in the cloud user settings, which the stand-in forgets on `stop`, so only the appearance can be checked that way). The settings screen follows the appearance but stays in Japanese.
- **Sign out of Quri**: `#quri-logout` in 「アカウント」. Works when the setup screen shows the sign-in step, and signing in again opens learning-app with the AI connection and the threads still there.

## Chat

- **Ask and get an answer**: fill `role=textbox[name=/質問を入力/]` and click 「送信」. Works when the `reply` text appears in full and the thread appears under 「最近のチャット」.
- **Ask about a lecture**: open a lecture from the home screen and ask in 「この講義について質問...」. Works when the last request in `.verify/model-requests.jsonl` has the course and lecture names in `instructions`.
- **Continue after a restart**: `stop`, `start` without `--fresh`, `sign-in`, and open the thread under 「最近のチャット」. Works when no new sign-in was needed and the question, the answer, and its materials are all there.
- **Quit while an answer is streaming**: queue a `reply` of tens of thousands of characters, ask, and `stop` before it ends. After a restart, works when the thread has the question and 「回答は途中で止まりました」, and 「メッセージを編集」 then 「編集を送信」 gets an answer. A killed app and `eval 'location.reload()'` give the same result.
- **Quit after a material is written**: queue a `write_…_artifact` tool call and then a long text `reply`, ask, and `stop` once the text starts. After a restart, works when the button to open the material appears under the question, above 「回答は途中で止まりました」, and opens it.
- **Continue after the backend dies**: queue a long text `reply`, ask, and run `pkill -9 -f "bin/quri-desktop-backend serve"` while the answer is arriving. Works when 「回答は途中で止まりました」 appears under the question without a restart or a reload, and the next question is answered.

## Projects

- **Create from a proposal**: queue a `propose_project` tool call (`title`, and optionally `goal` and `description` in Markdown) and then a text `reply`, and send a message. Works when 「プロジェクトを作りますか？」 shows them above the full answer, the sidebar list stays as it was, and only 「作る」 changes it to 「プロジェクトを作りました」 with 「プロジェクトを開く」 and adds the title under 「プロジェクト」 without a reload. The created card renders the description as Markdown. Without pressing, the next question is answered as usual. The reply is still shown after `eval 'location.reload()'` and a restart.
- **Edit a proposal before creating**: change 「タイトル」, 「ゴール」, or 「説明」 on the card (also after 「見送る」, or while the answer is still streaming) and click 「作る」. Works when the card, the sidebar, and `read_project` in the next answer all have the edited text, and an emptied goal or description is `null`. An empty title, a title over 100 characters, a goal over 500, or a description over 2000 shows the reason and disables 「作る」. Typing keeps its text and focus when the answer text starts and when the answer ends or fails; queue several `read_project` calls after the proposal for time to type. Edits also survive opening another chat and a backend that dies during the answer; only a reload loses them. While 「作る」 is being saved, both buttons stay disabled.
- **What the AI is told about a proposal**: `read_project` in a chat without a project returns an `open` proposal only when its card is in the version of the chat on the screen (edit a question so that only the new version has a proposal, then switch back with 「前のバージョン」: `"proposal": null`). A declined one is returned in every version.
- **Decline a proposal**: click 「見送る」. Works when the card reads 「プロジェクトを作るのを見送りました」 with 「作る」 left, no project is added, and another `propose_project` in the same chat shows nothing and has `"reason": "dismissed"` in the tool result. A new chat can propose again.
- **Propose again before an answer**: queue `propose_project` again in the same chat. Works when both cards have the buttons, and 「作る」 on one changes the other to 「別の提案からプロジェクトを作りました」 without buttons. A call without `title`, or in a chat of a project, shows nothing.
- **Open a project**: click it in the sidebar. Works when the screen shows the title, the goal (or 「まだ決まっていません」), the description rendered as Markdown if there is one, and the chat with the proposal it came from.
- **Start a chat in a project**: ask from the project screen with a `read_project` tool call and then a text `reply` queued. Works when the tool result in `.verify/model-requests.jsonl` has the title, goal, and description, and the new chat is listed on the project screen, also when you open another chat and come back before it is created, and after `stop`, `start` without `--fresh`, and `sign-in`.
- **Chats outside a project do not see it**: queue `read_project` and ask from the home screen. Works when the tool result has `"status": "no_project"`, and `proposal` is the proposal of that chat or `null`.
- **Change a project from a chat**: queue `update_project` with only the field to change in a chat of the project. Works when the step reads 「プロジェクトを変更しました」, the sidebar and the project screen show the new text, and the other fields stay as last saved, also when another chat of the project changed it. A changed `description` needs the `description_revision` that `read_project` returned; when it is missing, or another chat changed the description after that read, the result has `"reason": "stale_description"` and nothing changes. A refused change (a title over 100 characters) shows 「変更しませんでした」, unless later calls in the same answer save every field it tried to change. The step also stays under the question when the answer fails after it (queue calls to a tool that does not exist) or the stream ends without `finish`; for an edited question, the chat returns to the old question and the error says 「それまでに行った変更は保存されています。」.

## AI-generated materials

Queue a tool call and then a text `reply`, and ask for the material. Works when a button to open the material appears above the answer, the right panel shows its title and content, and the tool result in `.verify/model-requests.jsonl` has `"status": "saved"`.

- **Slides** (`write_slide_artifact`): 「スライドを開く」. The panel shows the first slide and 「1 / <count>」; 「次のスライド」 moves on.
- **HTML material** (`write_html_artifact`): 「HTML教材を開く」. The content is in `[frame=1]`, and its own buttons respond.
- **Text material** (`write_markdown_artifact`): 「テキスト教材を開く」. Headings, emphasis, and math are rendered, not shown as source.
- **A call that saves nothing**: queue a `write_…_artifact` tool call without its content (`html`, for example) and then a text `reply`. Works when the step reads 「変更しませんでした」 without a button to open a material, also after a restart.
- **Revise a material** (`edit_…`, with the `artifact_id` and `content_hash` of the last tool result): the panel shows the new content, and 「表示する履歴」 has one more entry.
- **See an earlier version**: `eval 'document.querySelector("select[aria-label=表示する履歴]").focus()'`, then `press ArrowUp`. The panel shows the earlier content.
