export interface DraftInput {
  recipientName: string
  recipientCompany: string
  category: string
  founderCompany: string
  enrichment?: {
    summary: string
    relevanceReasons: string[]
  } | null
}

export function buildReplyDraft(input: DraftInput) {
  const firstName = input.recipientName.trim().split(/\s+/)[0] || 'there'
  const category = input.category.toLowerCase()
  const aiReason = input.enrichment?.relevanceReasons[0]
  const context = aiReason
    ? `Your note stood out because ${aiReason.charAt(0).toLowerCase()}${aiReason.slice(1)}`
    : `Your ${category} note looks relevant to what we are working on right now.`

  return {
    subject: `Re: Your note to ${input.founderCompany}`,
    body: [
      `Hi ${firstName},`,
      '',
      `Thanks for reaching out${input.recipientCompany ? ` from ${input.recipientCompany}` : ''}. ${context}`,
      '',
      'I would like to learn a little more before deciding on the next step. Could you share the most useful detail or link I should review?',
      '',
      'Best,',
    ].join('\n'),
    source: input.enrichment ? 'ai' as const : 'template' as const,
  }
}
