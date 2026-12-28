import { Card } from '@/components/ui/card'
import type { DesktopSetup } from '../hooks/useDesktopSetup'
import { ActionButton } from './ActionButton'

interface FoldersSectionProps {
  setup: DesktopSetup
  folders: string[]
}

function folderName(folder: string) {
  const names = folder.split(/[\\/]/).filter(Boolean)
  return names.at(-1) ?? folder
}

export function FoldersSection({ setup, folders }: Readonly<FoldersSectionProps>) {
  return (
    <>
      <p className="text-sm leading-relaxed text-secondary-foreground">
        選んだフォルダのファイルを、AIが質問に答えるときに読みます。
      </p>
      {folders.length > 0 && (
        <Card className="py-0">
          <ul id="folder-list" className="divide-y divide-border">
            {folders.map((folder) => (
              <li key={folder} className="flex items-center gap-3 py-2 ps-4 pe-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{folderName(folder)}</p>
                  <p
                    data-folder-path
                    className="truncate text-xs text-secondary-foreground"
                    title={folder}
                  >
                    {folder}
                  </p>
                </div>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  aria-label={`${folder}を外す`}
                  onAction={() => setup.removeFolder(folder)}
                >
                  外す
                </ActionButton>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <ActionButton
        id="add-folder"
        variant="outline"
        className="self-start"
        onAction={setup.addFolder}
      >
        フォルダを追加
      </ActionButton>
      <p className="text-xs leading-relaxed text-secondary-foreground">
        読むのはPDF、PowerPoint、テキスト（メモやソースコードなど）です。隠しファイル（.envなど）は読みません。読んだ内容は、回答のためにOpenAIに送られます。
      </p>
    </>
  )
}
