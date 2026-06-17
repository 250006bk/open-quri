import { Ellipsis, ExternalLink, FolderOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { t } from '@/i18n/messages'

/** Google ドライブ（マイドライブ）の固定 URL。コピー先ファイルの場所は Quri から観測できないため一覧へ誘導する */
const GOOGLE_DRIVE_URL = 'https://drive.google.com/drive/my-drive'

export type ColabActionsProps = {
  /** ノートブックを Colab で開く URL（https://colab.research.google.com/drive/{fileId}） */
  colabUrl: string
  /**
   * このブラウザでこの教材の Colab を開いたことがあるか。
   * true のとき「Googleドライブを開く」導線を加え、コピーしたノートブックへのアクセスを補助する。
   */
  colabOpened: boolean
  /** 「Colab で開く」クリック時。container が localStorage への遷移記録に使う */
  onOpenColab?: () => void
}

/**
 * Colab 連携済みノートブック教材の遷移導線。
 * 教材プレビューダイアログでは「全画面で見る」（Quri 内の全画面閲覧）の左に置き、
 * 主アクションは置き換えない。
 *
 * 選択肢が「Colab で開く」1つだけのときは直置きのボタン、
 * Colab 遷移後に「Googleドライブを開く」が加わって2つになったら
 * 「...」メニューに折り込む。いずれも新規タブで開く。
 * Google ドライブ URL が紐づいた（= Colab URL を組み立てられる）教材でのみ表示する。
 */
export function ColabActions({ colabUrl, colabOpened, onOpenColab }: ColabActionsProps) {
  if (!colabOpened) {
    return (
      <Button variant="outline" asChild>
        <a href={colabUrl} target="_blank" rel="noopener noreferrer" onClick={onOpenColab}>
          <ExternalLink className="size-4" />
          {t('material_open_in_colab')}
        </a>
      </Button>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" aria-label={t('material_preview_more_actions')}>
          <Ellipsis className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <a href={colabUrl} target="_blank" rel="noopener noreferrer" onClick={onOpenColab}>
            <ExternalLink className="size-4" />
            {t('material_open_in_colab')}
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={GOOGLE_DRIVE_URL} target="_blank" rel="noopener noreferrer">
            <FolderOpen className="size-4" />
            {t('material_open_google_drive')}
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
