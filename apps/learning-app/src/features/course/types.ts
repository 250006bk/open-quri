export interface Material {
  id: string
  title: string
  document_type: 'file' | 'link'
  content_url: string | null
}

export interface CourseListItem {
  slug: string
  title: string
}
