import { ChevronRight } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

interface AiDataNoteProps {
  defaultOpen: boolean
}

export function AiDataNote({ defaultOpen }: Readonly<AiDataNoteProps>) {
  return (
    <Collapsible defaultOpen={defaultOpen}>
      <CollapsibleTrigger className="group flex items-center gap-1.5 rounded-lg text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <ChevronRight className="size-4 transition-transform group-data-[state=open]:rotate-90" />
        AIに送られるもの
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-2 flex list-disc flex-col gap-1 ps-5 text-xs leading-relaxed text-secondary-foreground">
          <li>
            質問と会話、開いている講座と講義の名前、AIが答えるために読んだ教材、プロジェクト、手元のファイルなどの内容は、OpenAIに送られます。
          </li>
          <li>
            {
              'どう記録されるか、AIの学習に使われるかは、お使いのプランや契約、設定によって変わります。学習への利用は、'
            }
            <a
              href="https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance"
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline underline-offset-4"
            >
              OpenAIの公式の説明
            </a>
            {'（英語）で確かめられます。'}
          </li>
          <li>
            機密情報を入れてよいかは、OpenAIとの契約と所属先の決まりに沿って、ご自身で判断してください。
          </li>
        </ul>
      </CollapsibleContent>
    </Collapsible>
  )
}
