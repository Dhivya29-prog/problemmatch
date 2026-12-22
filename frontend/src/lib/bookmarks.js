import { supabase } from './supabaseClient'

export async function fetchUserBookmarkIds(userId) {
  const { data, error } = await supabase
    .from('bookmarks')
    .select('problem_id')
    .eq('profile_id', userId)

  if (error) throw error
  return new Set((data || []).map((row) => row.problem_id))
}

export async function addBookmark(userId, problemId) {
  const { error } = await supabase.from('bookmarks').insert({
    profile_id: userId,
    problem_id: problemId,
  })
  if (error) throw error
}

export async function removeBookmark(userId, problemId) {
  const { error } = await supabase
    .from('bookmarks')
    .delete()
    .eq('profile_id', userId)
    .eq('problem_id', problemId)
  if (error) throw error
}
