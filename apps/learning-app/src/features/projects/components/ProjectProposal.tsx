import { useId } from 'react'
import { FolderOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useTranslation, type MessageKey } from '@/i18n/messages'
import { usePlatform } from '@/lib/platform'
import { useProjectProposal, type ProjectContent } from '../hooks/useProjectProposal'
import { useProposalDraftStore, type ProposalDraft } from '../stores/proposalDraftStore'
import { ProjectDescription } from './ProjectDescription'

const MAX_TITLE_LENGTH = 100
const MAX_GOAL_LENGTH = 500
const MAX_DESCRIPTION_LENGTH = 2000

/** AI がチャットに出したプロジェクトの提案。学ぶ人が「作る」を押すまで、プロジェクトはできない */
export function ProjectProposal({ proposalId }: Readonly<{ proposalId: string }>) {
  const t = useTranslation()
  const { openProject } = usePlatform()
  const { proposal, isLoadError, accept, dismiss, isReplying, isReplyError } =
    useProjectProposal(proposalId)

  if (!proposal) {
    return isLoadError ? (
      <p className="text-sm text-muted-foreground">{t('project_proposal_load_failed')}</p>
    ) : null
  }

  const isOpen = proposal.status === 'open'
  const heading = {
    open: t('project_proposal_heading'),
    accepted: t('project_proposal_accepted'),
    dismissed: t('project_proposal_dismissed'),
    closed: t('project_proposal_closed'),
  }[proposal.status]

  return (
    <section
      aria-label={heading}
      className="flex flex-col gap-4 rounded-lg border border-border bg-background p-4 text-sm"
    >
      <p className={isOpen ? 'font-medium text-foreground' : 'text-muted-foreground'}>{heading}</p>
      {isOpen || proposal.status === 'dismissed' ? (
        <ProposalReply
          proposed={proposal}
          onAccept={accept}
          onDismiss={isOpen ? dismiss : undefined}
          isReplying={isReplying}
          isReplyError={isReplyError}
        />
      ) : (
        <ProposalContent content={proposal} />
      )}
      {proposal.status === 'accepted' && openProject && (
        <div className="flex justify-end">
          <Button size="sm" variant="outline" onClick={() => openProject(proposal.project_id)}>
            <FolderOpen className="size-3.5" />
            {t('chat_tool_open_project')}
          </Button>
        </div>
      )}
    </section>
  )
}

function ProposalContent({ content }: Readonly<{ content: ProjectContent }>) {
  const t = useTranslation()
  return (
    <dl className="flex flex-col gap-4">
      <ContentItem label={t('project_title_heading')}>
        <p dir="auto" className="break-words">
          {content.title}
        </p>
      </ContentItem>
      {content.goal !== null && (
        <ContentItem label={t('project_goal_heading')}>
          <p dir="auto" className="break-words whitespace-pre-wrap">
            {content.goal}
          </p>
        </ContentItem>
      )}
      {content.description !== null && (
        <ContentItem label={t('project_description_heading')}>
          <ProjectDescription markdown={content.description} />
        </ContentItem>
      )}
    </dl>
  )
}

function ContentItem({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}

type ProposalReplyProps = Readonly<{
  proposed: ProjectContent & { id: string }
  onAccept: (content: ProjectContent) => void
  /** 見送った後の提案では、もう見送れないので渡さない */
  onDismiss?: () => void
  isReplying: boolean
  isReplyError: boolean
}>

/** サーバーと同じく、絵文字なども 1 文字と数える */
const lengthOf = (text: string) => [...text].length

/** 提案の内容を書き換えて、作るか見送る */
function ProposalReply({
  proposed,
  onAccept,
  onDismiss,
  isReplying,
  isReplyError,
}: ProposalReplyProps) {
  const t = useTranslation()
  const id = useId()
  const savedDraft = useProposalDraftStore((state) => state.drafts[proposed.id])
  const setDraft = useProposalDraftStore((state) => state.setDraft)
  const draft = savedDraft ?? {
    title: proposed.title,
    goal: proposed.goal ?? '',
    description: proposed.description ?? '',
  }
  const title = draft.title.trim()
  const goal = draft.goal.trim()
  const description = draft.description.trim()

  const tooLong = (text: string, max: number, message: MessageKey) =>
    lengthOf(text) > max ? t(message, { max }) : null
  const errors: Record<keyof ProposalDraft, string | null> = {
    title:
      title === ''
        ? t('project_proposal_title_required')
        : tooLong(title, MAX_TITLE_LENGTH, 'project_proposal_title_too_long'),
    goal: tooLong(goal, MAX_GOAL_LENGTH, 'project_proposal_goal_too_long'),
    description: tooLong(
      description,
      MAX_DESCRIPTION_LENGTH,
      'project_proposal_description_too_long'
    ),
  }

  const fieldProps = (name: keyof ProposalDraft) => ({
    id: `${id}-${name}`,
    dir: 'auto',
    value: draft[name],
    readOnly: isReplying,
    'aria-invalid': errors[name] !== null,
    'aria-describedby': errors[name] === null ? undefined : `${id}-${name}-error`,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft(proposed.id, { ...draft, [name]: event.target.value }),
  })
  const field = (name: keyof ProposalDraft, label: string, input: React.ReactNode) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-${name}`} className="text-xs text-muted-foreground">
        {label}
      </label>
      {input}
      {errors[name] !== null && (
        <p id={`${id}-${name}-error`} className="text-xs text-destructive">
          {errors[name]}
        </p>
      )}
    </div>
  )

  return (
    <>
      <div className="flex flex-col gap-4">
        {field(
          'title',
          t('project_title_heading'),
          <Input {...fieldProps('title')} className="rounded-xl px-3" />
        )}
        {field(
          'goal',
          t('project_goal_heading'),
          <Textarea
            {...fieldProps('goal')}
            rows={1}
            placeholder={t('project_proposal_goal_placeholder')}
            className="min-h-9 resize-none px-3"
          />
        )}
        {field(
          'description',
          t('project_description_heading'),
          <Textarea
            {...fieldProps('description')}
            placeholder={t('project_proposal_description_placeholder')}
            className="max-h-60 resize-none px-3"
          />
        )}
      </div>
      {onDismiss && <p className="text-xs text-muted-foreground">{t('project_proposal_effect')}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {isReplyError && (
          <p role="alert" className="text-xs text-destructive">
            {t('project_proposal_reply_failed')}
          </p>
        )}
        {onDismiss && (
          <Button size="sm" variant="ghost" disabled={isReplying} onClick={onDismiss}>
            {t('project_proposal_dismiss')}
          </Button>
        )}
        <Button
          size="sm"
          variant={onDismiss ? 'default' : 'outline'}
          disabled={isReplying || Object.values(errors).some((error) => error !== null)}
          onClick={() => onAccept({ title, goal: goal || null, description: description || null })}
        >
          {t('project_proposal_accept')}
        </Button>
      </div>
    </>
  )
}
