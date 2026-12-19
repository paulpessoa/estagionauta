import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/supabase/client'
import { Profile } from '@/types/profile'
import { queryKeys } from '@/lib/queryKeys'

// Explicit list: keeps BYOK key material and raw_import_data out of the browser
const PROFILE_COLUMNS =
  'id, email, full_name, avatar_url, role, credits, subscription_status, subscription_tier, phone, bio, course, university, period, linkedin_url, is_currently_interning, city_state, portfolio_url, github_url, experiences, education, skills, languages, privacy_settings, referral_code, referred_by, created_at, updated_at'

async function fetchProfile(userId: string): Promise<Profile | null> {
  try {
    const { data, error } = await supabase
      .from('user_profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .single()
    if (error) throw error
    return data as unknown as Profile
  } catch (error) {
    console.error('Error fetching profile:', error)
    return null
  }
}

export function useUserProfile(userId: string | null) {
  return useQuery({
    queryKey: userId ? queryKeys.profile.detail(userId) : queryKeys.profile.all,
    queryFn: () => (userId ? fetchProfile(userId) : Promise.resolve(null)),
    enabled: !!userId,
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  })
}