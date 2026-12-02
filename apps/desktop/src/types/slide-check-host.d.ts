// 検査の窓に preload が公開する口（learning-app が checkSlides を登録する）

interface SlideCheckHost {
  register(check: (markdown: string) => Promise<unknown>): void;
}
