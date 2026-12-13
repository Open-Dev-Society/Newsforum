-- Kyber Phase 2 Migration: Row Level Security (RLS) & Immutability Guards

-- 1. Enable RLS on every public application table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comment_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reputation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topic_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legacy_anonymous_engagements ENABLE ROW LEVEL SECURITY;

-- 2. Column & Ledger Protection Triggers

-- Prevent authenticated users from modifying privileged scoring/status/ownership fields on posts
CREATE OR REPLACE FUNCTION public.protect_post_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF COALESCE(auth.role(), '') = 'authenticated' THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.author_id IS DISTINCT FROM OLD.author_id
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.approval_rewarded IS DISTINCT FROM OLD.approval_rewarded
       OR NEW.upvote_count IS DISTINCT FROM OLD.upvote_count
       OR NEW.downvote_count IS DISTINCT FROM OLD.downvote_count
       OR NEW.vote_score IS DISTINCT FROM OLD.vote_score
       OR NEW.comment_count IS DISTINCT FROM OLD.comment_count
       OR NEW.bookmark_count IS DISTINCT FROM OLD.bookmark_count
       OR NEW.hot_score IS DISTINCT FROM OLD.hot_score
       OR NEW.signal_score IS DISTINCT FROM OLD.signal_score THEN
      RAISE EXCEPTION 'Protected post counters, status, or author fields can only be modified by trusted server operations.';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_post_privileged_fields ON public.posts;
CREATE TRIGGER trg_protect_post_privileged_fields
  BEFORE UPDATE ON public.posts
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_post_privileged_fields();

-- Prevent authenticated users from modifying privileged scoring/ownership/parent fields on comments
CREATE OR REPLACE FUNCTION public.protect_comment_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF COALESCE(auth.role(), '') = 'authenticated' THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.post_id IS DISTINCT FROM OLD.post_id
       OR NEW.parent_comment_id IS DISTINCT FROM OLD.parent_comment_id
       OR NEW.author_id IS DISTINCT FROM OLD.author_id
       OR NEW.upvote_count IS DISTINCT FROM OLD.upvote_count
       OR NEW.downvote_count IS DISTINCT FROM OLD.downvote_count
       OR NEW.vote_score IS DISTINCT FROM OLD.vote_score
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Protected comment counters or parent links can only be modified by trusted server operations.';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_comment_privileged_fields ON public.comments;
CREATE TRIGGER trg_protect_comment_privileged_fields
  BEFORE UPDATE ON public.comments
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_comment_privileged_fields();

-- Prevent authenticated users from modifying reputation_score, rank_tier, contribution_count, or role on profiles
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF COALESCE(auth.role(), '') = 'authenticated' THEN
    IF NEW.reputation_score IS DISTINCT FROM OLD.reputation_score
       OR NEW.rank_tier IS DISTINCT FROM OLD.rank_tier
       OR NEW.contribution_count IS DISTINCT FROM OLD.contribution_count
       OR NEW.role IS DISTINCT FROM OLD.role
       OR NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Protected profile scoring/role columns can only be modified by trusted server operations.';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_privileged_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileged_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_privileged_fields();

-- Enforce append-only immutability on reputation_events
CREATE OR REPLACE FUNCTION public.prevent_reputation_ledger_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'reputation_events is append-only; UPDATE and DELETE are forbidden.';
END;
$$;

DROP TRIGGER IF EXISTS trg_reputation_events_immutable ON public.reputation_events;
CREATE TRIGGER trg_reputation_events_immutable
  BEFORE UPDATE OR DELETE ON public.reputation_events
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_reputation_ledger_mutation();

-- 3. Public Read Policies (Anonymous browsing, searching, profiles, discussions)
DROP POLICY IF EXISTS "profiles_public_read" ON public.profiles;
CREATE POLICY "profiles_public_read"
  ON public.profiles FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "topics_public_read" ON public.topics;
CREATE POLICY "topics_public_read"
  ON public.topics FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "posts_public_read" ON public.posts;
CREATE POLICY "posts_public_read"
  ON public.posts FOR SELECT
  USING (status = 'published' AND deleted_at IS NULL);

DROP POLICY IF EXISTS "comments_public_read" ON public.comments;
CREATE POLICY "comments_public_read"
  ON public.comments FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "badges_public_read" ON public.badges;
CREATE POLICY "badges_public_read"
  ON public.badges FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "user_badges_public_read" ON public.user_badges;
CREATE POLICY "user_badges_public_read"
  ON public.user_badges FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "polls_public_read" ON public.polls;
CREATE POLICY "polls_public_read"
  ON public.polls FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "market_snapshots_public_read" ON public.market_snapshots;
CREATE POLICY "market_snapshots_public_read"
  ON public.market_snapshots FOR SELECT
  USING (true);

-- 4. Authenticated User Scoped Policies (Ownership enforced via auth.uid())

-- Profiles: users may update only their own non-privileged profile fields
DROP POLICY IF EXISTS "profiles_self_update" ON public.profiles;
CREATE POLICY "profiles_self_update"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Posts: authors may read their own pending/hidden posts; submissions & updates stay scoped
DROP POLICY IF EXISTS "posts_author_read_own" ON public.posts;
CREATE POLICY "posts_author_read_own"
  ON public.posts FOR SELECT
  TO authenticated
  USING (auth.uid() = author_id);

DROP POLICY IF EXISTS "posts_authenticated_insert" ON public.posts;
CREATE POLICY "posts_authenticated_insert"
  ON public.posts FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "posts_author_update" ON public.posts;
CREATE POLICY "posts_author_update"
  ON public.posts FOR UPDATE
  TO authenticated
  USING (auth.uid() = author_id AND deleted_at IS NULL)
  WITH CHECK (auth.uid() = author_id);

-- Comments: authenticated insert/edit own comments (server RPC handles delete reconciliation)
DROP POLICY IF EXISTS "comments_authenticated_insert" ON public.comments;
CREATE POLICY "comments_authenticated_insert"
  ON public.comments FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "comments_author_update" ON public.comments;
CREATE POLICY "comments_author_update"
  ON public.comments FOR UPDATE
  TO authenticated
  USING (auth.uid() = author_id AND is_deleted = false)
  WITH CHECK (auth.uid() = author_id);

-- Bookmarks: private per user
DROP POLICY IF EXISTS "bookmarks_own_select" ON public.bookmarks;
CREATE POLICY "bookmarks_own_select"
  ON public.bookmarks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "bookmarks_own_insert" ON public.bookmarks;
CREATE POLICY "bookmarks_own_insert"
  ON public.bookmarks FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "bookmarks_own_delete" ON public.bookmarks;
CREATE POLICY "bookmarks_own_delete"
  ON public.bookmarks FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Post Votes & Comment Votes: users may view only their own vote rows (writes go through trusted server/RPC)
DROP POLICY IF EXISTS "post_votes_own_select" ON public.post_votes;
CREATE POLICY "post_votes_own_select"
  ON public.post_votes FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "comment_votes_own_select" ON public.comment_votes;
CREATE POLICY "comment_votes_own_select"
  ON public.comment_votes FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "poll_votes_own_select" ON public.poll_votes;
CREATE POLICY "poll_votes_own_select"
  ON public.poll_votes FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Topic Follows & User Follows: user-scoped CRUD
DROP POLICY IF EXISTS "topic_follows_own_all" ON public.topic_follows;
CREATE POLICY "topic_follows_own_all"
  ON public.topic_follows FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_follows_own_all" ON public.user_follows;
CREATE POLICY "user_follows_own_all"
  ON public.user_follows FOR ALL
  TO authenticated
  USING (auth.uid() = follower_id)
  WITH CHECK (auth.uid() = follower_id);

-- Notifications: recipient-only read & mark read
DROP POLICY IF EXISTS "notifications_own_select" ON public.notifications;
CREATE POLICY "notifications_own_select"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = recipient_id);

DROP POLICY IF EXISTS "notifications_own_update" ON public.notifications;
CREATE POLICY "notifications_own_update"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = recipient_id)
  WITH CHECK (auth.uid() = recipient_id);

-- Reports: reporter can create & view own reports
DROP POLICY IF EXISTS "reports_own_select" ON public.reports;
CREATE POLICY "reports_own_select"
  ON public.reports FOR SELECT
  TO authenticated
  USING (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "reports_own_insert" ON public.reports;
CREATE POLICY "reports_own_insert"
  ON public.reports FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

-- Reputation Events: recipient may audit their own ledger; zero client write policies
DROP POLICY IF EXISTS "reputation_events_own_read" ON public.reputation_events;
CREATE POLICY "reputation_events_own_read"
  ON public.reputation_events FOR SELECT
  TO authenticated
  USING (auth.uid() = recipient_user_id);

-- Subscribers, Sync Runs & Legacy Anonymous Engagements: strictly server/service-role managed (zero anon/authenticated RLS policies)
