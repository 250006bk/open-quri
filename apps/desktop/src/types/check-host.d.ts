// 検査の名前は窓の URL（/?<名前>）と IPC のチャンネル（<名前>:request など）になる。learning-app の src/app/startCheck.ts と同じ名前

type CheckName = "slide-check" | "html-check";

// 検査の窓に preload が公開する口（learning-app が検査を登録する）
interface CheckHost {
  register(check: (source: string) => Promise<unknown>): void;
}

interface Window {
  quriCheckHost?: CheckHost;
}
