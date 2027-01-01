
import { useCallback, useEffect, useState } from 'react';
import { verifyTelegramUser } from './telegram-auth';
import { supabase } from './lib/supabase';
import {
  House, Search, Plus, Bookmark, BookmarkCheck, CircleUserRound, Heart,
  MessageCircle, ShieldCheck, Bell, MoreHorizontal,
  Send, ImagePlus, Trash2, Pencil, Save,
  Users, Ban, CheckCircle, RefreshCw, Sun, Moon, BookOpen
} from 'lucide-react';

type Post = {
  id: string;
  userId: string;
  text: string;
  author: string;
  authorAvatar: string | null;
  category: string;
  likes: number;
  comments: number;
  liked?: boolean;
  bookmarked?: boolean;
  image?: string;
};

type PostComment = {
  id: string;
  postId: string;
  userId: string;
  content: string;
  author: string;
  authorAvatar: string | null;
  createdAt: string;
};

type Profile = {
  id: string;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  role: string;
  status?: string | null;
  display_name: string | null;
  bio: string | null;
};

type AdminMember = Profile;

type Tab =
  | 'Лента'
  | 'Поиск'
  | 'Создать'
  | 'Подборки'
  | 'Профиль'
  | 'Админ';

type MemberAction = {
  userId: string;
  action: 'block' | 'unblock';
};

const allowedImageTypes = [
  'image/jpeg',
  'image/png',
  'image/webp'
];

const adminRoles = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'];

const isBlockedStatus = (status?: string | null) => {
  const value = (status ?? '').toLowerCase();

  return ['blocked', 'banned', 'suspended'].includes(value);
};

const memberDisplayName = (member: Profile) => {
  return member.display_name?.trim() ||
    [member.first_name, member.last_name]
      .filter(Boolean)
      .join(' ') ||
    (member.username ? `@${member.username}` : '') ||
    'Участник';
};

// Особое оформление для выбранного участника сообщества
const isMoonMemberName = (name?: string | null) => {
  return (name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase() === 'gusainieva patimat';
};

const renderMemberName = (name: string) => {
  const safeName = name?.trim() || 'Участник';

  if (!isMoonMemberName(safeName)) {
    return (
      <span className="member-name">
        <span className="member-name-text">{safeName}</span>
      </span>
    );
  }

  return (
    <span className="member-name member-name-special">
      <span className="member-name-text">{safeName}</span>
      <span className="member-name-crescent" aria-hidden="true">☾</span>
      <span className="member-name-arabic" lang="ar" dir="rtl">القمر</span>
    </span>
  );
};

export default function App() {
  const [tab, setTab] = useState<Tab>('Лента');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('tusbihun-theme') === 'dark'
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  });
  const [posts, setPosts] = useState<Post[]>([]);
  const [cat, setCat] = useState('Все');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [telegramName, setTelegramName] = useState('');

  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);

  const [isEditing, setIsEditing] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState('');
  const [profileSaveSuccess, setProfileSaveSuccess] = useState('');

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [avatarSuccess, setAvatarSuccess] = useState('');

  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState('');

  const [likeError, setLikeError] = useState('');
  const [likingPosts, setLikingPosts] = useState<string[]>([]);

  // Избранное
  const [bookmarkError, setBookmarkError] = useState('');
  const [bookmarkingPosts, setBookmarkingPosts] = useState<string[]>([]);

  // Комментарии
  const [commentsByPost, setCommentsByPost] = useState<
    Record<string, PostComment[]>
  >({});
  const [commentDrafts, setCommentDrafts] = useState<
    Record<string, string>
  >({});
  const [openCommentsPost, setOpenCommentsPost] = useState<string | null>(null);
  const [commentError, setCommentError] = useState('');
  const [sendingComments, setSendingComments] = useState<string[]>([]);

  // Редактирование и удаление публикаций
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingPostText, setEditingPostText] = useState('');
  const [savingPostId, setSavingPostId] = useState<string | null>(null);
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [postActionError, setPostActionError] = useState('');
  const [postActionSuccess, setPostActionSuccess] = useState('');

  // Панель администратора
  const [adminMembers, setAdminMembers] = useState<AdminMember[]>([]);
  const [adminMembersLoading, setAdminMembersLoading] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [adminMessage, setAdminMessage] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberAction, setMemberAction] = useState<MemberAction | null>(null);
  const [memberActionId, setMemberActionId] = useState<string | null>(null);

  const [confirmAdminPostId, setConfirmAdminPostId] = useState<string | null>(null);
  const [adminDeletingPostId, setAdminDeletingPostId] = useState<string | null>(null);

  const [draftImage, setDraftImage] = useState<File | null>(null);
  const [photo, setPhoto] = useState<string | undefined>();
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [publishSuccess, setPublishSuccess] = useState('');


  useEffect(() => {
    try {
      window.localStorage.setItem('tusbihun-theme', theme);
    } catch {
      // Если хранилище недоступно, тема всё равно действует до закрытия приложения.
    }
  }, [theme]);

  // Настраиваем viewport для Telegram WebView и мобильных экранов.
  // Масштабирование пользователем не запрещаем; автоувеличение полей предотвращается размером шрифта 16px.
  useEffect(() => {
    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!viewport) return;

    const previousContent = viewport.content;
    if (!previousContent.includes('viewport-fit=cover')) {
      viewport.content = `${previousContent}, viewport-fit=cover`;
    }

    return () => {
      viewport.content = previousContent;
    };
  }, []);

  const isAdmin = Boolean(
    profile && adminRoles.includes(profile.role)
  );

  // Показываем заставку до завершения первоначальной загрузки
  const isAppLoading = profileLoading || feedLoading;

  // Освобождаем временный адрес предпросмотра аватара
  useEffect(() => {
    if (!avatarPreview) return;

    return () => URL.revokeObjectURL(avatarPreview);
  }, [avatarPreview]);

  // Освобождаем временный адрес фотографии публикации
  useEffect(() => {
    if (!photo) return;

    return () => URL.revokeObjectURL(photo);
  }, [photo]);

  // Загружаем профиль, публикации, лайки, комментарии и избранное
  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      setProfileLoading(true);
      setFeedLoading(true);
      setProfileError('');
      setFeedError('');
      setLikeError('');
      setCommentError('');
      setBookmarkError('');

      try {
        const telegram = window.Telegram?.WebApp;
        const client = supabase;

        if (!client) {
          throw new Error('Supabase не подключён.');
        }

        const telegramUser = telegram?.initDataUnsafe?.user;

        if (telegramUser) {
          const displayName = telegramUser.username
            ? `@${telegramUser.username}`
            : [telegramUser.first_name, telegramUser.last_name]
                .filter(Boolean)
                .join(' ');

          if (displayName && !cancelled) {
            setTelegramName(displayName);
          }
        }

        if (!telegram?.initData) {
          throw new Error(
            'Открой приложение через кнопку бота в Telegram.'
          );
        }

        await verifyTelegramUser();

        if (cancelled) return;

        const { data: authData, error: authError } =
          await client.auth.getUser();

        if (authError || !authData.user) {
          throw new Error(
            authError?.message || 'Пользователь Supabase не найден.'
          );
        }

        const userId = authData.user.id;

        // Загружаем профиль
        const { data: profileData, error: profileQueryError } =
          await client
            .from('profiles')
            .select(
              'id, username, first_name, last_name, avatar_url, role, status, display_name, bio'
            )
            .eq('id', userId)
            .maybeSingle();

        if (cancelled) return;

        if (profileQueryError) {
          throw new Error(
            `Ошибка профиля: ${profileQueryError.message}`
          );
        }

        if (!profileData) {
          throw new Error('Профиль не найден.');
        }

        const currentProfile = profileData as Profile;
        setProfile(currentProfile);

        const displayName =
          currentProfile.display_name ||
          (currentProfile.username
            ? `@${currentProfile.username}`
            : [
                currentProfile.first_name,
                currentProfile.last_name
              ].filter(Boolean).join(' '));

        if (displayName) {
          setTelegramName(displayName);
        }

        setProfileLoading(false);

        // Загружаем публикации
        const { data: postsData, error: postsQueryError } =
          await client
            .from('posts')
            .select(
              'id, user_id, content, category, image_url, author_name, author_avatar_url, created_at'
            )
            .order('created_at', { ascending: false });

        if (cancelled) return;

        if (postsQueryError) {
          throw new Error(
            `Ошибка загрузки ленты: ${postsQueryError.message}`
          );
        }

        // Загружаем лайки
        const { data: likesData, error: likesQueryError } =
          await client
            .from('post_likes')
            .select('post_id, user_id');

        if (cancelled) return;

        if (likesQueryError) {
          throw new Error(
            `Ошибка загрузки лайков: ${likesQueryError.message}`
          );
        }

        const likeCounts = new Map<string, number>();
        const likedPostIds = new Set<string>();

        for (const likeItem of likesData ?? []) {
          const postId = String(likeItem.post_id);

          likeCounts.set(
            postId,
            (likeCounts.get(postId) ?? 0) + 1
          );

          if (likeItem.user_id === userId) {
            likedPostIds.add(postId);
          }
        }

        // Загружаем комментарии
        const { data: commentsData, error: commentsQueryError } =
          await client
            .from('post_comments')
            .select(
              'id, post_id, user_id, content, author_name, author_avatar_url, created_at'
            )
            .order('created_at', { ascending: true });

        if (cancelled) return;

        if (commentsQueryError) {
          throw new Error(
            `Ошибка загрузки комментариев: ${commentsQueryError.message}`
          );
        }

        const groupedComments: Record<string, PostComment[]> = {};

        for (const item of commentsData ?? []) {
          const postId = String(item.post_id);

          const comment: PostComment = {
            id: String(item.id),
            postId,
            userId: item.user_id,
            content: item.content,
            author: item.author_name || 'Участник',
            authorAvatar: item.author_avatar_url ?? null,
            createdAt: item.created_at
          };

          if (!groupedComments[postId]) {
            groupedComments[postId] = [];
          }

          groupedComments[postId].push(comment);
        }

        setCommentsByPost(groupedComments);

        // Загружаем избранное
        const { data: bookmarksData, error: bookmarksQueryError } =
          await client
            .from('post_bookmarks')
            .select('post_id')
            .eq('user_id', userId);

        if (cancelled) return;

        if (bookmarksQueryError) {
          throw new Error(
            `Ошибка загрузки избранного: ${bookmarksQueryError.message}`
          );
        }

        const bookmarkedPostIds = new Set<string>(
          (bookmarksData ?? []).map(
            (item: any) => String(item.post_id)
          )
        );

        // Собираем публикации
        const loadedPosts: Post[] = (postsData ?? []).map(
          (item: any) => ({
            id: String(item.id),
            userId: item.user_id,
            text: item.content,
            author: item.author_name || 'Участник',
            authorAvatar: item.author_avatar_url ?? null,
            category: item.category || 'Мысли',
            likes: likeCounts.get(String(item.id)) ?? 0,
            comments: groupedComments[String(item.id)]?.length ?? 0,
            liked: likedPostIds.has(String(item.id)),
            bookmarked: bookmarkedPostIds.has(String(item.id)),
            image: item.image_url ?? undefined
          })
        );

        setPosts(loadedPosts);

        console.log('ДАННЫЕ УСПЕШНО ЗАГРУЖЕНЫ');

      } catch (error) {
        const message = error instanceof Error
          ? error.message
          : String(error);

        if (!cancelled) {
          setProfileError(message);
          setFeedError(message);
        }

        console.error('ОШИБКА ЗАГРУЗКИ:', error);

      } finally {
        if (!cancelled) {
          setProfileLoading(false);
          setFeedLoading(false);
        }
      }
    };

    void loadData();

    return () => {
      cancelled = true;
    };
  }, []);

  // Обновление списка участников
  const refreshAdminMembers = useCallback(async () => {
    const client = supabase;

    if (!client || !profile || !isAdmin) {
      setAdminError('Недостаточно прав для просмотра участников.');
      return;
    }

    setAdminMembersLoading(true);
    setAdminError('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить администратора.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя.');
      }

      const { data, error } = await client
        .from('profiles')
        .select(
          'id, username, first_name, last_name, avatar_url, role, status, display_name, bio'
        );

      if (error) {
        throw new Error(error.message);
      }

      const members = (data ?? []) as AdminMember[];

      members.sort((a, b) =>
        memberDisplayName(a).localeCompare(
          memberDisplayName(b),
          'ru'
        )
      );

      setAdminMembers(members);

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setAdminError(message);
      console.error('ОШИБКА ЗАГРУЗКИ УЧАСТНИКОВ:', error);

    } finally {
      setAdminMembersLoading(false);
    }
  }, [profile, isAdmin]);

  // Загружаем участников, когда открыта панель администратора
  useEffect(() => {
    if (tab === 'Админ' && isAdmin) {
      void refreshAdminMembers();
    }
  }, [tab, isAdmin, refreshAdminMembers]);

  // Начало редактирования профиля
  const startEditing = () => {
    if (!profile) return;

    const currentName =
      profile.display_name ||
      [profile.first_name, profile.last_name]
        .filter(Boolean)
        .join(' ');

    setEditDisplayName(currentName);
    setEditBio(profile.bio ?? '');
    setProfileSaveError('');
    setProfileSaveSuccess('');
    setIsEditing(true);
  };

  // Сохранение имени и описания профиля
  const saveProfile = async () => {
    const client = supabase;

    if (!client || !profile) {
      setProfileSaveError('Не удалось подключиться к профилю.');
      return;
    }

    if (!editDisplayName.trim()) {
      setProfileSaveError('Укажи отображаемое имя.');
      return;
    }

    setProfileSaving(true);
    setProfileSaveError('');
    setProfileSaveSuccess('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить пользователя.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя.');
      }

      const { data, error } = await client
        .from('profiles')
        .update({
          display_name: editDisplayName.trim(),
          bio: editBio.trim() || null
        })
        .eq('id', profile.id)
        .select(
          'id, username, first_name, last_name, avatar_url, role, status, display_name, bio'
        )
        .single();

      if (error) {
        throw new Error(error.message);
      }

      setProfile(data as Profile);
      setTelegramName(editDisplayName.trim());
      setIsEditing(false);
      setProfileSaveSuccess('Изменения успешно сохранены!');

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setProfileSaveError(message);
      console.error('ОШИБКА СОХРАНЕНИЯ ПРОФИЛЯ:', error);

    } finally {
      setProfileSaving(false);
    }
  };

  // Выбор аватара профиля
  const chooseAvatar = (file?: File) => {
    if (!file) return;

    setAvatarError('');
    setAvatarSuccess('');

    if (!allowedImageTypes.includes(file.type)) {
      setAvatarError('Выбери JPG, PNG или WebP.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarError('Размер аватара не должен превышать 5 МБ.');
      return;
    }

    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  // Загрузка аватара
  const saveAvatar = async () => {
    const client = supabase;

    if (!client || !profile || !avatarFile) {
      setAvatarError('Сначала выбери фотографию.');
      return;
    }

    setAvatarSaving(true);
    setAvatarError('');
    setAvatarSuccess('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить пользователя.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Нельзя изменить чужой профиль.');
      }

      const extension = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp'
      }[avatarFile.type];

      if (!extension) {
        throw new Error('Неподдерживаемый формат.');
      }

      const filePath =
        `${profile.id}/avatar-${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await client.storage
        .from('avatars')
        .upload(filePath, avatarFile, {
          contentType: avatarFile.type,
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      const { data: urlData } = client.storage
        .from('avatars')
        .getPublicUrl(filePath);

      const { data, error } = await client
        .from('profiles')
        .update({
          avatar_url: urlData.publicUrl
        })
        .eq('id', profile.id)
        .select(
          'id, username, first_name, last_name, avatar_url, role, status, display_name, bio'
        )
        .single();

      if (error) {
        throw new Error(error.message);
      }

      setProfile(data as Profile);
      setAvatarFile(null);
      setAvatarPreview(null);
      setAvatarSuccess('Фотография успешно сохранена!');

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setAvatarError(message);
      console.error('ОШИБКА АВАТАРА:', error);

    } finally {
      setAvatarSaving(false);
    }
  };

  const cancelAvatar = () => {
    setAvatarFile(null);
    setAvatarPreview(null);
    setAvatarError('');
    setAvatarSuccess('');
  };

  // Выбор фотографии публикации
  const choosePhoto = (file?: File) => {
    if (!file) return;

    setPublishError('');
    setPublishSuccess('');

    if (!allowedImageTypes.includes(file.type)) {
      setPublishError('Выбери фотографию JPG, PNG или WebP.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setPublishError('Размер фотографии не должен превышать 10 МБ.');
      return;
    }

    setDraftImage(file);
    setPhoto(URL.createObjectURL(file));
  };

  // Удаление выбранной фотографии из формы публикации
  const removeDraftPhoto = () => {
    setDraftImage(null);
    setPhoto(undefined);
  };

  // Создание публикации
  const publish = async () => {
    const client = supabase;

    if (!client) {
      setPublishError('Supabase не подключён.');
      return;
    }

    if (!draft.trim()) {
      setPublishError('Напиши текст публикации.');
      return;
    }

    setPublishing(true);
    setPublishError('');
    setPublishSuccess('');

    let uploadedPath: string | null = null;

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Сначала войди через Telegram.');
      }

      if (!profile || profile.id !== authData.user.id) {
        throw new Error('Не удалось загрузить твой профиль.');
      }

      const authorName =
        profile.display_name?.trim() ||
        [profile.first_name, profile.last_name]
          .filter(Boolean)
          .join(' ') ||
        (profile.username ? `@${profile.username}` : '') ||
        telegramName ||
        'Участник';

      const authorAvatar = profile.avatar_url ?? null;

      let imageUrl: string | null = null;

      if (draftImage) {
        const extensions: Record<string, string> = {
          'image/jpeg': 'jpg',
          'image/png': 'png',
          'image/webp': 'webp'
        };

        const extension = extensions[draftImage.type];

        if (!extension) {
          throw new Error('Неподдерживаемый формат фотографии.');
        }

        if (draftImage.size > 10 * 1024 * 1024) {
          throw new Error('Фотография больше 10 МБ.');
        }

        const filePath =
          `${profile.id}/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await client.storage
          .from('post-images')
          .upload(filePath, draftImage, {
            contentType: draftImage.type,
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError) {
          throw new Error(
            `Ошибка загрузки фотографии: ${uploadError.message}`
          );
        }

        uploadedPath = filePath;

        const { data: urlData } = client.storage
          .from('post-images')
          .getPublicUrl(filePath);

        imageUrl = urlData.publicUrl;
      }

      const { data, error } = await client
        .from('posts')
        .insert({
          user_id: profile.id,
          content: draft.trim(),
          category: 'Мысли',
          image_url: imageUrl,
          author_name: authorName,
          author_avatar_url: authorAvatar
        })
        .select(
          'id, user_id, content, category, image_url, author_name, author_avatar_url, created_at'
        )
        .single();

      if (error) {
        throw new Error(
          `Не удалось сохранить публикацию: ${error.message}`
        );
      }

      const newPost: Post = {
        id: String(data.id),
        userId: data.user_id,
        text: data.content,
        author: data.author_name || authorName,
        authorAvatar: data.author_avatar_url ?? null,
        category: data.category || 'Мысли',
        likes: 0,
        comments: 0,
        liked: false,
        bookmarked: false,
        image: data.image_url ?? undefined
      };

      setPosts(current => [newPost, ...current]);

      uploadedPath = null;

      setDraft('');
      setDraftImage(null);
      setPhoto(undefined);
      setPublishError('');
      setPublishSuccess('Публикация успешно сохранена!');
      setTab('Лента');

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setPublishError(message);
      console.error('ОШИБКА ПУБЛИКАЦИИ:', error);

      if (uploadedPath && client) {
        const { error: cleanupError } = await client.storage
          .from('post-images')
          .remove([uploadedPath]);

        if (cleanupError) {
          console.error(
            'ОШИБКА УДАЛЕНИЯ ВРЕМЕННОГО ФАЙЛА:',
            cleanupError
          );
        }
      }

    } finally {
      setPublishing(false);
    }
  };

  // Сохранение лайка
  const like = async (id: string) => {
    const client = supabase;

    if (!client || !profile) {
      setLikeError('Не удалось определить пользователя. Перезагрузи приложение.');
      return;
    }

    const post = posts.find(item => item.id === id);

    if (!post || likingPosts.includes(id)) {
      return;
    }

    setLikingPosts(current => [...current, id]);
    setLikeError('');

    try {
      if (post.liked) {
        const { error } = await client
          .from('post_likes')
          .delete()
          .eq('post_id', id)
          .eq('user_id', profile.id);

        if (error) {
          throw new Error(error.message);
        }

        setPosts(current =>
          current.map(item =>
            item.id === id
              ? {
                  ...item,
                  liked: false,
                  likes: Math.max(0, item.likes - 1)
                }
              : item
          )
        );
      } else {
        const { error } = await client
          .from('post_likes')
          .insert({
            post_id: id,
            user_id: profile.id
          });

        if (error) {
          throw new Error(error.message);
        }

        setPosts(current =>
          current.map(item =>
            item.id === id
              ? {
                  ...item,
                  liked: true,
                  likes: item.likes + 1
                }
              : item
          )
        );
      }
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setLikeError(`Не удалось сохранить лайк: ${message}`);
      console.error('ОШИБКА ЛАЙКА:', error);
    } finally {
      setLikingPosts(current =>
        current.filter(postId => postId !== id)
      );
    }
  };

  // Добавление или удаление публикации из избранного
  const toggleBookmark = async (id: string) => {
    const client = supabase;

    if (!client || !profile) {
      setBookmarkError(
        'Не удалось определить пользователя. Перезагрузи приложение.'
      );
      return;
    }

    const post = posts.find(item => item.id === id);

    if (!post || bookmarkingPosts.includes(id)) {
      return;
    }

    setBookmarkingPosts(current => [...current, id]);
    setBookmarkError('');

    try {
      if (post.bookmarked) {
        const { error } = await client
          .from('post_bookmarks')
          .delete()
          .eq('post_id', id)
          .eq('user_id', profile.id);

        if (error) {
          throw new Error(error.message);
        }

        setPosts(current =>
          current.map(item =>
            item.id === id
              ? {
                  ...item,
                  bookmarked: false
                }
              : item
          )
        );

      } else {
        const { error } = await client
          .from('post_bookmarks')
          .insert({
            post_id: id,
            user_id: profile.id
          });

        if (error) {
          throw new Error(error.message);
        }

        setPosts(current =>
          current.map(item =>
            item.id === id
              ? {
                  ...item,
                  bookmarked: true
                }
              : item
          )
        );
      }
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setBookmarkError(
        `Не удалось изменить избранное: ${message}`
      );

      console.error('ОШИБКА ИЗБРАННОГО:', error);

    } finally {
      setBookmarkingPosts(current =>
        current.filter(postId => postId !== id)
      );
    }
  };

  // Начало редактирования собственной публикации
  const startEditingPost = (post: Post) => {
    if (!profile || post.userId !== profile.id) {
      setPostActionError('Можно редактировать только свои публикации.');
      return;
    }

    setEditingPostId(post.id);
    setEditingPostText(post.text);
    setConfirmDeletePostId(null);
    setPostActionError('');
    setPostActionSuccess('');
  };

  // Отмена редактирования публикации
  const cancelEditingPost = () => {
    setEditingPostId(null);
    setEditingPostText('');
    setSavingPostId(null);
    setPostActionError('');
  };

  // Сохранение нового текста публикации
  const savePostEdit = async (postId: string) => {
    const client = supabase;
    const newText = editingPostText.trim();
    const post = posts.find(item => item.id === postId);

    if (!client || !profile || !post) {
      setPostActionError('Не удалось найти публикацию или профиль.');
      return;
    }

    if (post.userId !== profile.id) {
      setPostActionError('Нельзя редактировать чужую публикацию.');
      return;
    }

    if (!newText) {
      setPostActionError('Текст публикации не может быть пустым.');
      return;
    }

    if (newText.length > 5000) {
      setPostActionError('Текст не должен превышать 5000 символов.');
      return;
    }

    setSavingPostId(postId);
    setPostActionError('');
    setPostActionSuccess('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить пользователя.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя.');
      }

      const { data, error } = await client
        .from('posts')
        .update({
          content: newText
        })
        .eq('id', postId)
        .eq('user_id', profile.id)
        .select('id, content')
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }

      if (!data) {
        throw new Error(
          'Публикация не найдена или у тебя нет прав на её изменение.'
        );
      }

      setPosts(current =>
        current.map(item =>
          item.id === postId
            ? {
                ...item,
                text: data.content
              }
            : item
        )
      );

      setEditingPostId(null);
      setEditingPostText('');
      setPostActionSuccess('Публикация успешно обновлена!');

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setPostActionError(
        `Не удалось сохранить публикацию: ${message}`
      );

      console.error('ОШИБКА РЕДАКТИРОВАНИЯ ПУБЛИКАЦИИ:', error);

    } finally {
      setSavingPostId(null);
    }
  };

  // Получаем путь фотографии внутри Storage из публичной ссылки
  const getPostImagePath = (imageUrl?: string): string | null => {
    if (!imageUrl) return null;

    try {
      const url = new URL(imageUrl);
      const marker = '/storage/v1/object/public/post-images/';
      const markerIndex = url.pathname.indexOf(marker);

      if (markerIndex === -1) {
        return null;
      }

      const encodedPath = url.pathname.slice(
        markerIndex + marker.length
      );

      return decodeURIComponent(encodedPath) || null;
    } catch {
      return null;
    }
  };

  // Удаление собственной публикации
  const deletePost = async (postId: string) => {
    const client = supabase;
    const post = posts.find(item => item.id === postId);

    if (!client || !profile || !post) {
      setPostActionError('Не удалось найти публикацию или профиль.');
      return;
    }

    if (post.userId !== profile.id) {
      setPostActionError('Нельзя удалять чужую публикацию.');
      return;
    }

    setDeletingPostId(postId);
    setPostActionError('');
    setPostActionSuccess('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить пользователя.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя.');
      }

      const { data, error } = await client
        .from('posts')
        .delete()
        .eq('id', postId)
        .eq('user_id', profile.id)
        .select('id')
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }

      if (!data) {
        throw new Error(
          'Публикация не найдена или у тебя нет прав на удаление.'
        );
      }

      setPosts(current =>
        current.filter(item => item.id !== postId)
      );

      setCommentsByPost(current => {
        const updated = { ...current };
        delete updated[postId];
        return updated;
      });

      setCommentDrafts(current => {
        const updated = { ...current };
        delete updated[postId];
        return updated;
      });

      if (openCommentsPost === postId) {
        setOpenCommentsPost(null);
      }

      setConfirmDeletePostId(null);

      const imagePath = getPostImagePath(post.image);

      if (imagePath && imagePath.startsWith(`${profile.id}/`)) {
        const { error: imageDeleteError } = await client.storage
          .from('post-images')
          .remove([imagePath]);

        if (imageDeleteError) {
          console.error(
            'ПУБЛИКАЦИЯ УДАЛЕНА, НО ФОТО НЕ УДАЛЕНО:',
            imageDeleteError
          );

          setPostActionSuccess(
            'Публикация удалена, но фотографию не удалось удалить из хранилища.'
          );
        } else {
          setPostActionSuccess(
            'Публикация и фотография успешно удалены!'
          );
        }
      } else {
        setPostActionSuccess('Публикация успешно удалена!');
      }

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setPostActionError(
        `Не удалось удалить публикацию: ${message}`
      );

      console.error('ОШИБКА УДАЛЕНИЯ ПУБЛИКАЦИИ:', error);

    } finally {
      setDeletingPostId(null);
    }
  };

  // Отправка комментария
  const addComment = async (postId: string) => {
    const client = supabase;
    const content = (commentDrafts[postId] ?? '').trim();

    if (!client || !profile) {
      setCommentError('Не удалось определить пользователя. Перезагрузи приложение.');
      return;
    }

    if (!content) {
      setCommentError('Напиши комментарий перед отправкой.');
      return;
    }

    if (content.length > 2000) {
      setCommentError('Комментарий не должен быть длиннее 2000 символов.');
      return;
    }

    if (sendingComments.includes(postId)) {
      return;
    }

    setSendingComments(current => [...current, postId]);
    setCommentError('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить пользователя.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя. Перезагрузи приложение.');
      }

      const authorName =
        profile.display_name?.trim() ||
        [profile.first_name, profile.last_name]
          .filter(Boolean)
          .join(' ') ||
        (profile.username ? `@${profile.username}` : '') ||
        telegramName ||
        'Участник';

      const { data, error } = await client
        .from('post_comments')
        .insert({
          post_id: postId,
          user_id: profile.id,
          content,
          author_name: authorName,
          author_avatar_url: profile.avatar_url
        })
        .select(
          'id, post_id, user_id, content, author_name, author_avatar_url, created_at'
        )
        .single();

      if (error) {
        throw new Error(error.message);
      }

      const newComment: PostComment = {
        id: String(data.id),
        postId: String(data.post_id),
        userId: data.user_id,
        content: data.content,
        author: data.author_name || authorName,
        authorAvatar: data.author_avatar_url ?? null,
        createdAt: data.created_at
      };

      setCommentsByPost(current => ({
        ...current,
        [postId]: [
          ...(current[postId] ?? []),
          newComment
        ]
      }));

      setPosts(current =>
        current.map(item =>
          item.id === postId
            ? {
                ...item,
                comments: item.comments + 1
              }
            : item
        )
      );

      setCommentDrafts(current => ({
        ...current,
        [postId]: ''
      }));

      setCommentError('');

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setCommentError(
        `Не удалось отправить комментарий: ${message}`
      );

      console.error('ОШИБКА КОММЕНТАРИЯ:', error);

    } finally {
      setSendingComments(current =>
        current.filter(id => id !== postId)
      );
    }
  };

  // Форматирование даты комментария
  const formatCommentDate = (date: string) => {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return '';
    }

    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    }).format(parsedDate);
  };

  // Блокировка или разблокировка участника
  const changeMemberStatus = async (
    userId: string,
    action: 'block' | 'unblock'
  ) => {
    const client = supabase;

    if (!client || !profile || !isAdmin) {
      setAdminError('Недостаточно прав для управления участниками.');
      return;
    }

    if (userId === profile.id) {
      setAdminError('Нельзя изменить собственный статус.');
      return;
    }

    const member = adminMembers.find(item => item.id === userId);

    if (!member) {
      setAdminError('Участник не найден.');
      return;
    }

    if (member.role === 'SUPER_ADMIN') {
      setAdminError('Нельзя изменить статус главного администратора.');
      return;
    }

    setMemberActionId(userId);
    setAdminError('');
    setAdminMessage('');
    setMemberAction(null);

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить администратора.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя.');
      }

      // Вызываем защищённую серверную функцию
      if (action === 'block') {
        const { error } = await client.rpc('admin_block_user', {
          target_user_id: userId
        });

        if (error) {
          throw new Error(error.message);
        }
      } else {
        const { error } = await client.rpc('admin_unblock_user', {
          target_user_id: userId
        });

        if (error) {
          throw new Error(error.message);
        }
      }

      const newStatus = action === 'block' ? 'blocked' : 'active';

      setAdminMembers(current =>
        current.map(item =>
          item.id === userId
            ? {
                ...item,
                status: newStatus
              }
            : item
        )
      );

      setAdminMessage(
        action === 'block'
          ? `Участник ${memberDisplayName(member)} заблокирован.`
          : `Участник ${memberDisplayName(member)} разблокирован.`
      );

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setAdminError(
        `Не удалось изменить статус участника: ${message}`
      );

      console.error('ОШИБКА УПРАВЛЕНИЯ УЧАСТНИКОМ:', error);

    } finally {
      setMemberActionId(null);
    }
  };

  // Удаление публикации администратором
  const adminDeletePost = async (postId: string) => {
    const client = supabase;
    const post = posts.find(item => item.id === postId);

    if (!client || !profile || !isAdmin || !post) {
      setAdminError('Нет прав или публикация не найдена.');
      return;
    }

    setAdminDeletingPostId(postId);
    setAdminError('');
    setAdminMessage('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить администратора.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя.');
      }

      // RLS-политика проверяет право администратора на сервере
      const { data, error } = await client
        .from('posts')
        .delete()
        .eq('id', postId)
        .select('id')
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }

      if (!data) {
        throw new Error(
          'Публикация не найдена или сервер не разрешил её удаление.'
        );
      }

      setPosts(current =>
        current.filter(item => item.id !== postId)
      );

      setCommentsByPost(current => {
        const updated = { ...current };
        delete updated[postId];
        return updated;
      });

      setCommentDrafts(current => {
        const updated = { ...current };
        delete updated[postId];
        return updated;
      });

      if (openCommentsPost === postId) {
        setOpenCommentsPost(null);
      }

      setConfirmAdminPostId(null);

      // Удаляем фотографию публикации из Storage
      const imagePath = getPostImagePath(post.image);

      if (imagePath) {
        const { error: imageError } = await client.storage
          .from('post-images')
          .remove([imagePath]);

        if (imageError) {
          console.error('НЕ УДАЛОСЬ УДАЛИТЬ ФОТО:', imageError);

          setAdminMessage(
            'Публикация удалена, но фотографию не удалось удалить из хранилища.'
          );
        } else {
          setAdminMessage('Публикация и фотография удалены.');
        }
      } else {
        setAdminMessage('Публикация успешно удалена.');
      }

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setAdminError(`Ошибка модерации: ${message}`);
      console.error('ОШИБКА МОДЕРАЦИИ:', error);

    } finally {
      setAdminDeletingPostId(null);
    }
  };

  // Список отфильтрованных участников
  const filteredAdminMembers = adminMembers.filter(member => {
    const searchText = (
      memberDisplayName(member) +
      ' ' +
      (member.username ?? '') +
      ' ' +
      member.role
    ).toLowerCase();

    return searchText.includes(memberSearch.toLowerCase());
  });

  // Фильтрация публикаций
  const shown = posts.filter(
    p =>
      (cat === 'Все' || p.category === cat) &&
      (tab !== 'Поиск' ||
        (p.text + p.author)
          .toLowerCase()
          .includes(query.toLowerCase()))
  );

  const savedPosts = posts.filter(post => post.bookmarked);

  // Кнопки управления своими публикациями
  const renderPostOwnerActions = (post: Post) => {
    if (!profile || post.userId !== profile.id) {
      return null;
    }

    const isEditingThis = editingPostId === post.id;
    const isSavingThis = savingPostId === post.id;
    const isDeletingThis = deletingPostId === post.id;

    return (
      <div style={{
        marginTop: 12,
        paddingTop: 10,
        borderTop: '1px solid rgba(0,0,0,0.08)'
      }}>
        {!isEditingThis ? (
          <div style={{
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap'
          }}>
            <button
              className="outline"
              onClick={() => startEditingPost(post)}
              disabled={isDeletingThis}
            >
              <Pencil size={15} />
              Редактировать
            </button>

            <button
              className="outline"
              onClick={() => {
                setConfirmDeletePostId(post.id);
                setPostActionError('');
                setPostActionSuccess('');
              }}
              disabled={isDeletingThis}
            >
              <Trash2 size={15} />
              Удалить
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            <strong>Редактирование публикации</strong>

            <textarea
              className="edit-post-input"
              rows={5}
              maxLength={5000}
              value={editingPostText}
              onChange={e => setEditingPostText(e.target.value)}
              placeholder="Текст публикации..."
              disabled={isSavingThis}
            />

            <small className="hint">
              {editingPostText.length}/5000 символов
            </small>

            <div style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap'
            }}>
              <button
                className="primary"
                onClick={() => void savePostEdit(post.id)}
                disabled={isSavingThis || !editingPostText.trim()}
              >
                <Save size={15} />
                {isSavingThis ? 'Сохраняем...' : 'Сохранить изменения'}
              </button>

              <button
                className="outline"
                onClick={cancelEditingPost}
                disabled={isSavingThis}
              >
                Отмена
              </button>
            </div>
          </div>
        )}

        {confirmDeletePostId === post.id && (
          <div style={{
            marginTop: 10,
            padding: 12,
            borderRadius: 10,
            background: 'rgba(180,35,24,0.07)'
          }}>
            <strong>Удалить эту публикацию?</strong>

            <p className="hint">
              Она исчезнет из ленты. Связанные лайки,
              комментарии и сохранения тоже будут удалены.
            </p>

            <div style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap'
            }}>
              <button
                className="primary"
                onClick={() => void deletePost(post.id)}
                disabled={isDeletingThis}
              >
                <Trash2 size={15} />
                {isDeletingThis ? 'Удаляем...' : 'Да, удалить'}
              </button>

              <button
                className="outline"
                onClick={() => setConfirmDeletePostId(null)}
                disabled={isDeletingThis}
              >
                Отмена
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Комментарии одной публикации
  const renderComments = (post: Post) => {
    if (openCommentsPost !== post.id) return null;

    return (
      <section
        className="comments-panel"
        style={{
          marginTop: 14,
          padding: 14,
          borderRadius: 12,
          background: 'var(--surface-soft)'
        }}
      >
        <h3 style={{ margin: '0 0 12px' }}>
          Комментарии ({post.comments})
        </h3>

        {(commentsByPost[post.id] ?? []).length === 0 ? (
          <p className="hint">
            Пока нет комментариев. Будь первым!
          </p>
        ) : (
          <div style={{
            display: 'grid',
            gap: 12,
            marginBottom: 14
          }}>
            {(commentsByPost[post.id] ?? []).map(comment => (
              <div
                key={comment.id}
                style={{
                  display: 'flex',
                  gap: 9,
                  alignItems: 'flex-start'
                }}
              >
                {comment.authorAvatar ? (
                  <img
                    src={comment.authorAvatar}
                    alt=""
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      flexShrink: 0
                    }}
                  />
                ) : (
                  <span
                    className="avatar"
                    style={{
                      width: 32,
                      height: 32,
                      minWidth: 32,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {comment.author[0] || 'У'}
                  </span>
                )}

                <div style={{
                  minWidth: 0,
                  flex: 1
                }}>
                  <div className="comment-author-line" style={{
                    display: 'flex',
                    gap: 8,
                    flexWrap: 'nowrap',
                    alignItems: 'baseline',
                    minWidth: 0
                  }}>
                    <strong className={isMoonMemberName(comment.author) ? 'special-author-name' : ''}>{renderMemberName(comment.author)}</strong>
                    <small className="hint">
                      {formatCommentDate(comment.createdAt)}
                    </small>
                  </div>

                  <p style={{
                    margin: '4px 0 0',
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere'
                  }}>
                    {comment.content}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="comment-composer">
          <label className="comment-composer-label" htmlFor={`comment-${post.id}`}>
            <span className="composer-caption">ОСТАВЬ СВОИ МЫСЛИ</span>
            <textarea
              id={`comment-${post.id}`}
              className="comment-composer-input"
              rows={3}
              maxLength={2000}
              value={commentDrafts[post.id] ?? ''}
              onChange={e => {
                setCommentDrafts(current => ({
                  ...current,
                  [post.id]: e.target.value
                }));

                if (commentError) {
                  setCommentError('');
                }
              }}
              placeholder="Напиши несколько тёплых слов..."
              disabled={sendingComments.includes(post.id)}
            />
          </label>

          <div className="composer-footer">
            <small className="composer-counter">
              {(commentDrafts[post.id] ?? '').length} / 2000
            </small>
            <button
              className="primary composer-send"
              onClick={() => void addComment(post.id)}
              disabled={
                sendingComments.includes(post.id) ||
                !(commentDrafts[post.id] ?? '').trim()
              }
              aria-label="Отправить комментарий"
            >
              <Send size={16} />
              {sendingComments.includes(post.id) ? 'Отправляем...' : 'Отправить'}
            </button>
          </div>
        </div>

        {commentError && (
          <p style={{
            color: '#b42318',
            overflowWrap: 'anywhere',
            marginBottom: 0
          }}>
            {commentError}
          </p>
        )}
      </section>
    );
  };

  // Карточка публикации
  const renderPostCard = (p: Post) => (
    <article className={`post ${isMoonMemberName(p.author) ? 'post-moon-member' : ''}`} key={p.id}>
      <div className="posttop">
        <span className="avatar">
          {p.authorAvatar ? (
            <img
              src={p.authorAvatar}
              alt="Аватар автора"
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                objectFit: 'cover'
              }}
            />
          ) : (
            p.author[0] || 'У'
          )}
        </span>

        <div className={`post-author-meta ${isMoonMemberName(p.author) ? 'special-post-author-meta' : ''}`}>
          <b className={isMoonMemberName(p.author) ? 'special-author-name' : ''}>{renderMemberName(p.author)}</b>
          <small>Литературный дневник</small>
        </div>

        <MoreHorizontal className="more" />
      </div>

      {p.image && (
        <img
          className="postimage"
          src={p.image}
          alt="Фотография публикации"
          loading="lazy"
        />
      )}

      <div className="copy">{p.text}</div>

      <div className="meta">
        <span>{p.category}</span>
        <span>Публикация</span>
      </div>

      <div className="actions">
        <button
          className={p.liked ? 'liked' : ''}
          onClick={() => void like(p.id)}
          disabled={likingPosts.includes(p.id)}
          aria-label={p.liked ? 'Убрать лайк' : 'Поставить лайк'}
        >
          <Heart size={17} />{p.likes}
        </button>

        <button
          className={openCommentsPost === p.id ? 'liked' : ''}
          onClick={() => {
            setOpenCommentsPost(current =>
              current === p.id ? null : p.id
            );
            setCommentError('');
          }}
          aria-expanded={openCommentsPost === p.id}
          aria-label="Открыть комментарии"
        >
          <MessageCircle size={17} />{p.comments}
        </button>

        <button
          className={p.bookmarked ? 'save saved' : 'save'}
          onClick={() => void toggleBookmark(p.id)}
          disabled={bookmarkingPosts.includes(p.id)}
          aria-pressed={Boolean(p.bookmarked)}
        >
          <Bookmark
            size={17}
            fill={p.bookmarked ? 'currentColor' : 'none'}
          />
          {bookmarkingPosts.includes(p.id)
            ? 'Сохраняем...'
            : p.bookmarked
              ? 'Сохранено'
              : 'Сохранить'}
        </button>
      </div>

      {renderPostOwnerActions(p)}
      {renderComments(p)}
    </article>
  );

  return (
    <div className="shell" data-theme={theme}>
    <style>{`
      .shell[data-theme="light"] {
        --page-bg: #f7f1e9;
        --surface: #fffdf9;
        --surface-soft: #f1e7dc;
        --surface-tint: #faf3eb;
        --ink: #45372d;
        --muted: #938174;
        --accent: #bd9254;
        --accent-strong: #9b713b;
        --line: #e7d8c5;
        --soft-shadow: 0 12px 32px rgba(91, 67, 43, 0.08);
        --app-background: var(--page-bg);
        color-scheme: light;
        background: var(--page-bg);
        color: var(--ink);
      }

      .shell[data-theme="dark"] {
        /* Возвращаем первоначальную шоколадную палитру тёмной темы */
        --page-bg: #211d1d;
        --surface: #2b2525;
        --surface-soft: #342c2c;
        --surface-tint: #3a3031;
        --ink: #f0e5df;
        --muted: #b6a49c;
        --accent: #bd9254;
        --accent-strong: #dfb86e;
        --line: #4a3d3b;
        --soft-shadow: 0 14px 34px rgba(0, 0, 0, 0.24);
        --app-background: var(--page-bg);
        color-scheme: dark;
        background: var(--page-bg);
        color: var(--ink);
      }

      .shell[data-theme] {
        min-height: 100vh;
        background: var(--page-bg);
        color: var(--ink);
        transition: background-color 220ms ease, color 220ms ease;
      }

      .shell[data-theme] > header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        box-sizing: border-box;
        min-height: 76px;
        padding: max(8px, env(safe-area-inset-top)) 16px 10px;
        background: var(--page-bg);
        color: var(--ink);
        border-bottom: 1px solid var(--line);
      }

      .shell[data-theme] .brand {
        display: flex;
        align-items: center;
        gap: 11px;
        min-width: 0;
      }

      .shell[data-theme] .brand .mark {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 48px;
        width: 48px;
        height: 48px;
        box-sizing: border-box;
        color: var(--accent-strong);
        background: var(--surface);
        border: 1px solid var(--line);
        border-radius: 50%;
        box-shadow: 0 5px 16px rgba(120, 83, 75, 0.07);
        font-family: "Noto Naskh Arabic", "Amiri", Georgia, serif;
        font-size: 34px;
        line-height: 1;
      }

      .shell[data-theme] .brand > div {
        min-width: 0;
      }

      .shell[data-theme] .brand small {
        display: block;
        margin-top: 3px;
        font-size: 11px;
        line-height: 1.25;
      }

      .shell[data-theme] .brand b {
        display: block;
        color: var(--ink);
        font-family: Georgia, 'Times New Roman', serif;
        font-size: clamp(17px, 4.2vw, 21px);
        font-weight: 600;
        line-height: 1.12;
        letter-spacing: 0.1px;
      }

      .shell[data-theme] .brand small,
      .shell[data-theme] .hint,
      .shell[data-theme] .posttop small,
      .shell[data-theme] .heading small {
        color: var(--muted);
      }

      .shell[data-theme] .theme-toggle {
        width: 36px;
        height: 36px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border: 1px solid var(--line);
        border-radius: 50%;
        background: var(--surface);
        color: var(--accent-strong);
        box-shadow: 0 4px 14px rgba(90, 65, 55, 0.05);
      }

      .shell[data-theme] .theme-toggle:active {
        transform: scale(0.96);
      }

      .shell[data-theme] > header .bare {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        padding: 0;
      }

      .shell[data-theme] .heading h2,
      .shell[data-theme] .panel h2 {
        color: var(--ink);
        font-family: Georgia, 'Times New Roman', serif;
        font-weight: 500;
        letter-spacing: -0.3px;
      }

      .shell[data-theme] .heading {
        align-items: center;
      }

      .shell[data-theme] .chips {
        gap: 8px;
        padding: 5px 1px 12px;
        scrollbar-width: none;
      }

      .shell[data-theme] .chips::-webkit-scrollbar {
        display: none;
      }

      .shell[data-theme] .chip {
        border: 1px solid var(--line);
        border-radius: 999px;
        background: var(--surface);
        color: var(--muted);
        transition: background-color 180ms ease, color 180ms ease, border-color 180ms ease;
      }

      .shell[data-theme] .chip.active {
        border-color: var(--accent);
        background: var(--accent);
        color: #fffaf7;
        box-shadow: 0 5px 14px rgba(160, 111, 103, 0.16);
      }

      .shell[data-theme] .post {
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 22px;
        background: var(--surface);
        color: var(--ink);
        box-shadow: var(--soft-shadow);
      }

      .shell[data-theme] .posttop {
        padding: 17px 17px 13px;
      }

      .shell[data-theme] .posttop b {
        color: var(--ink);
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 16px;
        font-weight: 600;
      }

      .shell[data-theme] .avatar {
        overflow: hidden;
        border: 1px solid var(--line);
        background: var(--surface-soft);
        color: var(--accent-strong);
      }

      .shell[data-theme] .postimage {
        display: block;
        width: 100%;
        max-height: 390px;
        object-fit: cover;
      }

      .shell[data-theme] .copy {
        padding: 5px 18px 12px;
        color: var(--ink);
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 16px;
        line-height: 1.75;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }

      .shell[data-theme] .meta {
        padding: 0 18px 13px;
        color: var(--muted);
      }

      .shell[data-theme] .meta span:first-child {
        color: var(--accent-strong);
      }

      .shell[data-theme] .actions {
        border-top: 1px solid var(--line);
        padding: 10px 12px;
      }

      .shell[data-theme] .actions button,
      .shell[data-theme] .bare {
        color: var(--muted);
        background: transparent;
        border-color: transparent;
      }

      .shell[data-theme] .actions button.liked,
      .shell[data-theme] .actions button.saved {
        color: var(--accent-strong);
      }

      .shell[data-theme] .outline {
        border: 1px solid var(--line);
        border-radius: 999px;
        background: var(--surface);
        color: var(--accent-strong);
      }

      .shell[data-theme] .primary {
        border: 1px solid var(--accent);
        border-radius: 999px;
        background: var(--accent);
        color: #fffaf7;
        box-shadow: 0 6px 16px rgba(160, 111, 103, 0.15);
      }

      .shell[data-theme] .search,
      .shell[data-theme] input,
      .shell[data-theme] textarea,
      .shell[data-theme] select {
        border-color: var(--line);
        border-radius: 14px;
        background: var(--surface);
        color: var(--ink);
      }

      .shell[data-theme] input::placeholder,
      .shell[data-theme] textarea::placeholder {
        color: var(--muted);
        opacity: 0.8;
      }

      .shell[data-theme] .comments-panel,
      .shell[data-theme] .panel,
      .shell[data-theme] .empty {
        border-color: var(--line);
        background: var(--surface);
        color: var(--ink);
      }

      .shell[data-theme] .empty {
        border: 1px dashed var(--line);
        border-radius: 20px;
      }

      .shell[data-theme] > nav {
        border-top: 1px solid var(--line);
        background: var(--surface);
        box-shadow: 0 -8px 26px rgba(70, 50, 45, 0.045);
      }

      .shell[data-theme] > nav button {
        color: var(--muted);
        transition: color 180ms ease, transform 180ms ease;
      }

      .shell[data-theme] > nav button.selected {
        color: var(--accent-strong);
      }

      .shell[data-theme] > nav button.selected svg {
        stroke-width: 2.2;
      }

      .shell[data-theme] > footer {
        color: var(--muted);
        border-color: var(--line);
      }

      .shell[data-theme] .admin {
        border: 1px solid var(--line);
        background: var(--surface);
        color: var(--accent-strong);
      }

      .shell[data-theme] .post button,
      .shell[data-theme] .panel button,
      .shell[data-theme] .heading button {
        transition: background-color 180ms ease, color 180ms ease, transform 180ms ease;
      }

      .shell[data-theme] button:focus-visible,
      .shell[data-theme] input:focus-visible,
      .shell[data-theme] textarea:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 3px;
      }

      @media (prefers-reduced-motion: reduce) {
        .shell[data-theme] *,
        .shell[data-theme] *::before,
        .shell[data-theme] *::after {
          transition-duration: 0.01ms !important;
          animation-duration: 0.01ms !important;
        }
      }

      /* Компактная шапка с лёгкими орнаментами */
      .shell[data-theme] > header {
        position: relative;
        isolation: isolate;
        overflow: hidden;
        background-color: var(--page-bg);
        background-image:
          radial-gradient(ellipse at 4% 5%, color-mix(in srgb, var(--accent) 12%, transparent) 0 2px, transparent 3px),
          repeating-radial-gradient(ellipse at 2% 12%, transparent 0 18px, color-mix(in srgb, var(--accent) 12%, transparent) 18.5px 19.5px, transparent 20px 31px),
          radial-gradient(ellipse at 96% 0%, color-mix(in srgb, var(--accent) 9%, transparent), transparent 42%);
        border-bottom: 1px solid color-mix(in srgb, var(--accent) 35%, var(--line));
      }

      .shell[data-theme] > header::after {
        content: '';
        position: absolute;
        left: 18px;
        right: 18px;
        bottom: 0;
        height: 1px;
        background: linear-gradient(90deg, transparent, var(--accent), transparent);
        opacity: 0.5;
        pointer-events: none;
      }

      .shell[data-theme] .brand,
      .shell[data-theme] > header > div:last-child {
        position: relative;
        z-index: 1;
      }

      .shell[data-theme] .brand .mark {
        position: relative;
        isolation: isolate;
        overflow: hidden;
        border: 1.5px solid var(--accent) !important;
        background:
          radial-gradient(circle at center, var(--surface) 0 47%, transparent 48%),
          repeating-conic-gradient(from 0deg, color-mix(in srgb, var(--accent) 18%, var(--surface)) 0deg 2deg, var(--surface) 2deg 15deg);
        box-shadow: 0 5px 16px rgba(120, 83, 45, 0.09), inset 0 0 0 3px color-mix(in srgb, var(--accent) 13%, transparent);
      }

      .shell[data-theme] .brand .mark::before {
        content: '';
        position: absolute;
        inset: 5px;
        border: 1px solid color-mix(in srgb, var(--accent) 66%, transparent);
        border-radius: 50%;
        background: repeating-conic-gradient(from 22.5deg, transparent 0deg 14deg, color-mix(in srgb, var(--accent) 22%, transparent) 14deg 15deg, transparent 15deg 30deg);
        -webkit-mask: radial-gradient(circle, transparent 0 55%, #000 56% 64%, transparent 65%);
        mask: radial-gradient(circle, transparent 0 55%, #000 56% 64%, transparent 65%);
        pointer-events: none;
      }

      .shell[data-theme] .brand .mark::after {
        content: '';
        position: absolute;
        inset: 10px;
        border: 1px solid color-mix(in srgb, var(--accent) 42%, transparent);
        border-radius: 9px;
        transform: rotate(45deg);
        pointer-events: none;
      }

      .shell[data-theme] .brand .mark-letter {
        position: relative;
        z-index: 2;
        display: block;
        color: var(--accent-strong);
        text-shadow: 0 2px 7px color-mix(in srgb, var(--accent) 25%, transparent);
      }

      /* Имена авторов в одну строку */
      .shell[data-theme] .posttop {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }

      .shell[data-theme] .posttop .post-author-meta {
        flex: 1 1 0;
        min-width: 0;
        overflow: hidden;
      }

      .shell[data-theme] .posttop .post-author-meta > b {
        display: block;
        min-width: 0;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: clamp(13px, 3.8vw, 16px);
      }

      .shell[data-theme] .posttop .post-author-meta > b > span {
        display: inline-flex;
        max-width: 100%;
        min-width: 0;
        flex-wrap: nowrap;
        white-space: nowrap;
        vertical-align: middle;
      }

      .shell[data-theme] .posttop .more {
        flex: 0 0 auto;
      }

      .shell[data-theme] .comment-author-line {
        display: flex;
        min-width: 0;
        align-items: baseline;
        gap: 7px;
        overflow: hidden;
      }

      .shell[data-theme] .comment-author-line > strong {
        display: block;
        flex: 0 1 auto;
        min-width: 0;
        max-width: 72%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 14px;
      }

      .shell[data-theme] .comment-author-line > strong > span {
        display: inline-flex;
        max-width: 100%;
        min-width: 0;
        overflow: hidden;
        vertical-align: middle;
      }

      .shell[data-theme] .comment-author-line > small {
        flex: 0 0 auto;
        white-space: nowrap;
        font-size: 11px;
      }

      /* Поля не увеличивают экран при фокусе */
      .shell[data-theme] input:not([type="file"]),
      .shell[data-theme] textarea,
      .shell[data-theme] select {
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        font-size: 16px !important;
        line-height: 1.55;
        -webkit-text-size-adjust: 100%;
        touch-action: manipulation;
        -webkit-appearance: none;
        appearance: none;
      }

      .shell[data-theme] textarea {
        min-height: 104px;
        padding: 16px 17px;
        border: 1px solid var(--line) !important;
        border-radius: 19px !important;
        background: linear-gradient(145deg, var(--surface-tint), var(--surface)) !important;
        color: var(--ink) !important;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.42), 0 6px 18px rgba(74,54,39,0.045);
        font-family: Georgia, 'Times New Roman', serif;
        resize: vertical;
        outline: none;
        transition: border-color 180ms ease, box-shadow 180ms ease, background 180ms ease;
      }

      .shell[data-theme] textarea:focus {
        border-color: var(--accent) !important;
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent), 0 8px 22px rgba(74,54,39,0.07);
      }

      .shell[data-theme] textarea::placeholder {
        color: var(--muted) !important;
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 15px;
        font-style: italic;
        opacity: 0.86;
      }

      .shell[data-theme] .comment-composer {
        position: relative;
        display: block;
        margin-top: 5px;
        padding: 9px 10px 10px;
        border: 1px solid var(--line);
        border-radius: 21px;
        background: linear-gradient(135deg, var(--surface-tint), var(--surface));
        box-shadow: 0 7px 20px rgba(74,54,39,0.045);
      }

      .shell[data-theme] .composer-caption {
        display: block;
        margin: 3px 4px 7px;
        color: var(--accent-strong);
        font-family: Arial, sans-serif;
        font-size: 9px;
        font-weight: 700;
        letter-spacing: 1.7px;
      }

      .shell[data-theme] .comment-composer-input {
        min-height: 78px;
        padding: 9px 10px 7px;
        border: 0 !important;
        border-radius: 13px !important;
        background: transparent !important;
        box-shadow: none !important;
      }

      .shell[data-theme] .post-composer-label {
        display: block;
        margin-top: 18px;
        color: var(--ink);
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 15px;
      }

      .shell[data-theme] .post-composer-input {
        min-height: 210px;
        margin-top: 9px;
        padding: 20px;
        border-radius: 23px !important;
        background:
          linear-gradient(145deg, var(--surface-tint), var(--surface)) !important;
        line-height: 1.75;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.5), 0 10px 26px rgba(74,54,39,0.055);
      }

      .shell[data-theme] .edit-post-input,
      .shell[data-theme] .profile-bio-input {
        min-height: 125px;
        margin-top: 7px;
        border-radius: 19px !important;
      }

      .shell[data-theme] > main {
        padding-bottom: calc(118px + env(safe-area-inset-bottom)) !important;
        background-image: radial-gradient(ellipse at 8% 0%, color-mix(in srgb, var(--accent) 5%, transparent), transparent 38%);
      }

      .shell[data-theme] > nav,
      .shell[data-theme] > nav.bottom-island {
        position: fixed !important;
        left: 12px !important;
        right: 12px !important;
        bottom: calc(10px + env(safe-area-inset-bottom)) !important;
        z-index: 1000 !important;
        display: grid !important;
        grid-template-columns: repeat(5, minmax(0, 1fr)) !important;
        align-items: center !important;
        justify-content: stretch !important;
        gap: 4px !important;
        width: auto !important;
        max-width: 520px !important;
        height: 74px !important;
        margin: 0 auto !important;
        padding: 7px 9px !important;
        box-sizing: border-box !important;
        overflow: visible !important;
        border: 1px solid color-mix(in srgb, var(--accent) 32%, var(--line)) !important;
        border-radius: 26px !important;
        background: color-mix(in srgb, var(--surface) 91%, transparent) !important;
        box-shadow: 0 12px 34px rgba(44, 32, 24, 0.16), inset 0 1px 0 rgba(255,255,255,0.48) !important;
        -webkit-backdrop-filter: blur(20px) saturate(1.25);
        backdrop-filter: blur(20px) saturate(1.25);
      }

      .shell[data-theme] > nav .nav-item {
        display: flex !important;
        position: relative;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 4px !important;
        width: 100% !important;
        min-width: 0 !important;
        height: 58px !important;
        margin: 0 !important;
        padding: 4px 2px !important;
        border: 0 !important;
        border-radius: 18px !important;
        background: transparent !important;
        color: var(--muted) !important;
        font-size: 10px !important;
        line-height: 1 !important;
        font-weight: 500;
        white-space: nowrap;
        transform: none !important;
        box-shadow: none !important;
        -webkit-tap-highlight-color: transparent;
      }

      .shell[data-theme] > nav .nav-item svg {
        display: block;
        flex: 0 0 auto;
        width: 21px;
        height: 21px;
        transition: color 180ms ease, opacity 180ms ease;
      }

      .shell[data-theme] > nav .nav-item.selected:not(.nav-create) {
        color: var(--accent-strong) !important;
        background: color-mix(in srgb, var(--accent) 10%, transparent) !important;
      }

      .shell[data-theme] > nav .nav-item.selected:not(.nav-create)::after {
        content: '';
        position: absolute;
        bottom: 1px;
        left: 50%;
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: var(--accent-strong);
        transform: translateX(-50%);
      }

      .shell[data-theme] > nav .nav-item.nav-create {
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        justify-self: center !important;
        align-self: center !important;
        width: 50px !important;
        min-width: 50px !important;
        height: 50px !important;
        padding: 0 !important;
        margin: 0 !important;
        border: 1px solid color-mix(in srgb, var(--accent-strong) 55%, var(--accent)) !important;
        border-radius: 50% !important;
        background: linear-gradient(145deg, #c99d5d, #a97936) !important;
        color: #fffaf1 !important;
        box-shadow: 0 6px 16px rgba(139, 94, 39, 0.28), inset 0 1px 0 rgba(255,255,255,0.45) !important;
        transform: none !important;
        top: 0 !important;
      }

      .shell[data-theme] > nav .nav-item.nav-create svg {
        width: 24px;
        height: 24px;
        stroke-width: 2;
      }

      .shell[data-theme] > nav .nav-item.nav-create span {
        display: none !important;
      }

      .shell[data-theme] > nav .nav-item:active {
        transform: scale(0.96) !important;
      }

      .shell[data-theme] > nav .nav-item.nav-create:active {
        transform: scale(0.96) !important;
      }

      .shell[data-theme] .post {
        background-image: radial-gradient(ellipse at 100% 0%, color-mix(in srgb, var(--accent) 7%, transparent), transparent 38%);
      }

      .shell[data-theme] .posttop .avatar {
        flex: 0 0 40px;
        width: 40px;
        height: 40px;
        border-radius: 50%;
      }

      @media (max-width: 360px) {
        .shell[data-theme] > header {
          padding-left: 12px;
          padding-right: 12px;
        }

        .shell[data-theme] .brand {
          gap: 8px;
        }

        .shell[data-theme] .brand .mark {
          flex-basis: 43px;
          width: 43px;
          height: 43px;
          font-size: 30px;
        }

        .shell[data-theme] .brand b {
          font-size: 16px;
        }

        .shell[data-theme] .brand small {
          font-size: 10px;
        }

        .shell[data-theme] > nav,
        .shell[data-theme] > nav.bottom-island {
          left: 8px !important;
          right: 8px !important;
          gap: 1px !important;
          padding-left: 5px !important;
          padding-right: 5px !important;
        }

        .shell[data-theme] > nav .nav-item {
          font-size: 9px !important;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .shell[data-theme] > nav .nav-item,
        .shell[data-theme] > nav .nav-item svg {
          transition: none !important;
        }
      }

      .shell[data-theme] > header {
        min-height: 82px;
      }

      .shell[data-theme] .header-flourish {
        position: absolute;
        top: -5px;
        right: 0;
        width: 170px;
        height: 82px;
        color: var(--accent-strong);
        opacity: 0.34;
        pointer-events: none;
        z-index: 0;
      }

      .shell[data-theme="dark"] .header-flourish {
        opacity: 0.42;
      }

      .shell[data-theme] .brand .mark {
        background: radial-gradient(circle at center, var(--surface) 0 48%, color-mix(in srgb, var(--accent) 10%, var(--surface)) 49% 100%) !important;
        border: 1.5px solid var(--accent) !important;
        box-shadow: 0 5px 16px color-mix(in srgb, var(--accent) 18%, transparent), inset 0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent) !important;
      }

      .shell[data-theme] .brand .mark::before {
        inset: 3px !important;
        border: 1px solid color-mix(in srgb, var(--accent) 58%, transparent) !important;
        background: none !important;
        -webkit-mask: none !important;
        mask: none !important;
      }

      .shell[data-theme] .brand .mark::after {
        inset: 8px !important;
        border: 1px solid color-mix(in srgb, var(--accent) 34%, transparent) !important;
        border-radius: 8px !important;
      }

      .shell[data-theme] .mark-ornament {
        position: absolute;
        inset: 0;
        z-index: 1;
        width: 100%;
        height: 100%;
        color: color-mix(in srgb, var(--accent-strong) 83%, transparent);
        pointer-events: none;
      }

      .shell[data-theme] .brand .mark-letter {
        z-index: 3;
        font-size: 30px;
        line-height: 1;
        text-shadow: 0 1px 5px color-mix(in srgb, var(--accent) 23%, transparent);
      }

      .shell[data-theme] .member-name {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        max-width: 100%;
        min-width: 0;
        vertical-align: middle;
        white-space: nowrap;
        flex-wrap: nowrap;
        overflow: hidden;
      }

      .shell[data-theme] .member-name-text {
        display: inline-block;
        min-width: 0;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .shell[data-theme] .member-name-crescent {
        flex: 0 0 auto;
        color: #c99a32;
        font-size: 17px;
        line-height: 1;
      }

      .shell[data-theme] .member-name-arabic {
        flex: 0 0 auto;
        color: #c99a32;
        font-size: 14px;
        font-weight: 700;
        line-height: 1.2;
      }

      .shell[data-theme] .posttop .post-author-meta > b,
      .shell[data-theme] .comment-author-line > strong {
        min-width: 0;
        white-space: nowrap !important;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .shell[data-theme] .posttop .post-author-meta > b .member-name,
      .shell[data-theme] .comment-author-line > strong .member-name {
        max-width: 100%;
        min-width: 0;
        vertical-align: middle;
      }

      .shell[data-theme] input:not([type="file"]),
      .shell[data-theme] textarea,
      .shell[data-theme] select,
      .shell[data-theme] .comment-composer-input,
      .shell[data-theme] .post-composer-input {
        font-size: 16px !important;
        -webkit-text-size-adjust: 100% !important;
        text-size-adjust: 100% !important;
        touch-action: manipulation;
        scroll-margin-bottom: 150px;
      }

      .shell[data-theme] .comment-composer {
        display: block;
        margin-top: 12px;
        padding: 13px 14px 11px;
        border: 1px solid color-mix(in srgb, var(--accent) 38%, var(--line));
        border-radius: 22px;
        background: linear-gradient(145deg, var(--surface-tint), var(--surface));
        box-shadow: 0 8px 24px rgba(58, 42, 31, 0.07), inset 0 1px 0 rgba(255,255,255,0.42);
      }

      .shell[data-theme] .comment-composer-label {
        display: block;
        min-width: 0;
      }

      .shell[data-theme] .comment-composer-input {
        display: block;
        width: 100%;
        min-height: 68px;
        padding: 8px 3px 4px;
        border: 0 !important;
        border-radius: 0 !important;
        background: transparent !important;
        box-shadow: none !important;
        color: var(--ink) !important;
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 16px !important;
        line-height: 1.55;
        resize: none;
      }

      .shell[data-theme] .comment-composer-input:focus {
        border: 0 !important;
        outline: none !important;
        box-shadow: none !important;
      }

      .shell[data-theme] .comment-composer-input::placeholder {
        color: var(--muted) !important;
        font-style: italic;
      }

      .shell[data-theme] .composer-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding-top: 9px;
        border-top: 1px solid color-mix(in srgb, var(--accent) 20%, var(--line));
      }

      .shell[data-theme] .composer-counter {
        color: var(--muted);
        font-size: 11px;
        letter-spacing: 0.2px;
      }

      .shell[data-theme] .composer-send {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-height: 38px;
        padding: 8px 15px;
        border-radius: 999px;
        font-size: 13px;
        line-height: 1;
      }

      .shell[data-theme] .post-composer-card {
        margin-top: 15px;
        padding: 16px;
        border: 1px solid color-mix(in srgb, var(--accent) 38%, var(--line));
        border-radius: 24px;
        background: linear-gradient(145deg, var(--surface-tint), var(--surface));
        box-shadow: 0 10px 28px rgba(58, 42, 31, 0.075), inset 0 1px 0 rgba(255,255,255,0.46);
      }

      .shell[data-theme] .post-composer-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .shell[data-theme] .post-composer-heading > div {
        display: grid;
        gap: 4px;
        min-width: 0;
      }

      .shell[data-theme] .post-composer-subtitle {
        color: var(--muted);
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 12px;
        font-style: italic;
      }

      .shell[data-theme] .post-composer-emblem {
        display: grid;
        place-items: center;
        flex: 0 0 38px;
        width: 38px;
        height: 38px;
        border: 1px solid var(--line);
        border-radius: 50%;
        color: var(--accent-strong);
        background: var(--surface);
      }

      .shell[data-theme] .post-composer-label {
        display: block;
        margin-top: 10px;
      }

      .shell[data-theme] .post-composer-input {
        display: block;
        width: 100%;
        min-height: 210px;
        padding: 16px 3px 12px;
        border: 0 !important;
        border-top: 1px solid color-mix(in srgb, var(--accent) 22%, var(--line)) !important;
        border-radius: 0 !important;
        background: transparent !important;
        color: var(--ink) !important;
        box-shadow: none !important;
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 17px !important;
        line-height: 1.8;
        resize: vertical;
      }

      .shell[data-theme] .post-composer-input:focus {
        outline: none !important;
        box-shadow: none !important;
        border-color: var(--accent) !important;
      }

      .shell[data-theme] .post-composer-input::placeholder {
        color: var(--muted) !important;
        font-size: 16px;
        font-style: italic;
      }

      .shell[data-theme] .post-composer-footer {
        margin-top: 2px;
      }

      .shell[data-theme] > nav.bottom-island {
        transform: translateZ(0);
        will-change: transform;
      }

      .shell[data-theme] > nav.bottom-island .nav-item {
        position: relative !important;
        inset: auto !important;
        align-self: center !important;
        justify-self: center !important;
        translate: 0 0 !important;
        line-height: 1 !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create {
        position: relative !important;
        display: grid !important;
        place-items: center !important;
        align-self: center !important;
        justify-self: center !important;
        top: auto !important;
        bottom: auto !important;
        left: auto !important;
        right: auto !important;
        margin: 0 !important;
        padding: 0 !important;
        line-height: 0 !important;
        vertical-align: middle !important;
        translate: 0 0 !important;
        transform: translateY(0) !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create svg {
        display: block;
        margin: auto;
        transform: translateY(0);
      }

      .shell[data-theme] > nav.bottom-island .nav-item:not(.nav-create) {
        transition: color 220ms ease, background 220ms ease, transform 220ms cubic-bezier(.2,.8,.2,1);
      }

      .shell[data-theme] > nav.bottom-island .nav-item.selected:not(.nav-create) {
        transform: translateY(-2px) !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create:active {
        transform: scale(0.94) translateY(0) !important;
      }

      @media (max-width: 380px) {
        .shell[data-theme] .brand b {
          font-size: clamp(15px, 4vw, 18px);
        }
        .shell[data-theme] .brand small {
          font-size: 9px;
        }
        .shell[data-theme] .brand .mark {
          flex-basis: 44px;
          width: 44px;
          height: 44px;
        }
        .shell[data-theme] .member-name-arabic {
          font-size: 12px;
        }
        .shell[data-theme] .posttop .post-author-meta > b {
          font-size: 13px;
        }
      }

      .shell[data-theme] {
        position: relative;
        width: 100%;
        max-width: 100%;
        min-height: 100dvh;
        box-sizing: border-box;
        overflow-x: clip;
      }

      .shell[data-theme] > header {
        position: relative !important;
        display: flex !important;
        flex-flow: row nowrap !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 9px !important;
        width: 100% !important;
        height: 82px !important;
        min-height: 82px !important;
        max-height: 82px !important;
        box-sizing: border-box !important;
        padding: 8px 13px !important;
        margin: 0 !important;
        overflow: hidden !important;
      }

      .shell[data-theme] .brand {
        display: flex !important;
        flex: 1 1 auto !important;
        align-items: center !important;
        gap: 9px !important;
        width: auto !important;
        min-width: 0 !important;
        max-width: calc(100% - 84px) !important;
        margin: 0 !important;
      }

      .shell[data-theme] .brand .mark {
        display: flex !important;
        position: relative !important;
        flex: 0 0 46px !important;
        width: 46px !important;
        height: 46px !important;
        min-width: 46px !important;
        margin: 0 !important;
      }

      .shell[data-theme] .brand > div {
        display: block !important;
        flex: 1 1 auto !important;
        width: 0 !important;
        min-width: 0 !important;
        overflow: hidden !important;
      }

      .shell[data-theme] .brand b {
        display: block !important;
        width: 100% !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        white-space: nowrap !important;
        font-size: clamp(14px, 4vw, 18px) !important;
        line-height: 1.15 !important;
      }

      .shell[data-theme] .brand small {
        display: block !important;
        width: 100% !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        white-space: nowrap !important;
        font-size: 10px !important;
        line-height: 1.2 !important;
      }

      .shell[data-theme] > header > div:last-child {
        display: flex !important;
        flex: 0 0 auto !important;
        align-items: center !important;
        justify-content: flex-end !important;
        gap: 6px !important;
        width: auto !important;
        min-width: 76px !important;
        margin: 0 !important;
      }

      .shell[data-theme] .header-flourish {
        top: 0 !important;
        right: 0 !important;
        width: 116px !important;
        height: 78px !important;
        opacity: 0.2 !important;
      }

      .shell[data-theme] > main {
        display: block;
        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
        margin: 0 auto !important;
        padding-top: 14px !important;
        padding-bottom: calc(112px + env(safe-area-inset-bottom)) !important;
        overflow: visible;
      }

      .shell[data-theme] > nav.bottom-island {
        position: fixed !important;
        left: 50% !important;
        right: auto !important;
        bottom: calc(10px + env(safe-area-inset-bottom)) !important;
        transform: translateX(-50%) !important;
        display: grid !important;
        grid-template-columns: repeat(5, minmax(0, 1fr)) !important;
        align-items: center !important;
        justify-content: stretch !important;
        gap: 3px !important;
        width: min(520px, calc(100vw - 24px)) !important;
        max-width: calc(100vw - 24px) !important;
        height: 74px !important;
        min-height: 74px !important;
        max-height: 74px !important;
        margin: 0 !important;
        padding: 7px 8px !important;
        box-sizing: border-box !important;
        overflow: visible !important;
        border: 1px solid color-mix(in srgb, var(--accent) 36%, var(--line)) !important;
        border-radius: 25px !important;
        background: color-mix(in srgb, var(--surface) 94%, transparent) !important;
        box-shadow: 0 12px 34px rgba(20, 14, 12, 0.24), inset 0 1px 0 rgba(255,255,255,0.12) !important;
        -webkit-backdrop-filter: blur(20px) saturate(1.2) !important;
        backdrop-filter: blur(20px) saturate(1.2) !important;
        z-index: 9999 !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item {
        position: relative !important;
        display: flex !important;
        flex-flow: column nowrap !important;
        align-items: center !important;
        justify-content: center !important;
        justify-self: stretch !important;
        align-self: center !important;
        gap: 4px !important;
        width: 100% !important;
        min-width: 0 !important;
        max-width: 100% !important;
        height: 58px !important;
        min-height: 58px !important;
        margin: 0 !important;
        padding: 3px 1px !important;
        border: 0 !important;
        border-radius: 16px !important;
        background: transparent !important;
        color: var(--muted) !important;
        font-size: 10px !important;
        font-weight: 500 !important;
        line-height: 1 !important;
        white-space: nowrap !important;
        transform: none !important;
        box-shadow: none !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item svg {
        display: block !important;
        flex: 0 0 auto !important;
        width: 21px !important;
        height: 21px !important;
        margin: 0 !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.selected:not(.nav-create) {
        color: var(--accent-strong) !important;
        background: color-mix(in srgb, var(--accent) 11%, transparent) !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create {
        display: flex !important;
        position: relative !important;
        align-items: center !important;
        justify-content: center !important;
        justify-self: center !important;
        align-self: center !important;
        flex: 0 0 50px !important;
        width: 50px !important;
        min-width: 50px !important;
        max-width: 50px !important;
        height: 50px !important;
        min-height: 50px !important;
        max-height: 50px !important;
        margin: 0 !important;
        padding: 0 !important;
        border: 1px solid #d5ad68 !important;
        border-radius: 50% !important;
        background: linear-gradient(145deg, #c99d5d, #a97936) !important;
        color: #fffaf1 !important;
        box-shadow: 0 6px 16px rgba(139, 94, 39, 0.28), inset 0 1px 0 rgba(255,255,255,0.35) !important;
        line-height: 0 !important;
        transform: none !important;
        top: auto !important;
        bottom: auto !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create svg {
        display: block !important;
        width: 24px !important;
        height: 24px !important;
        margin: 0 !important;
        transform: none !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create span {
        display: none !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item:active {
        transform: scale(0.96) !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create:active {
        transform: scale(0.94) !important;
      }

      .shell[data-theme] > footer {
        padding-bottom: calc(100px + env(safe-area-inset-bottom));
      }

      .shell[data-theme="dark"] .post,
      .shell[data-theme="dark"] .panel,
      .shell[data-theme="dark"] .comments-panel,
      .shell[data-theme="dark"] .comment-composer,
      .shell[data-theme="dark"] .post-composer-card {
        background-color: var(--surface);
      }

      .shell[data-theme="dark"] .post,
      .shell[data-theme="dark"] .panel,
      .shell[data-theme="dark"] .comments-panel {
        border-color: var(--line);
      }

      .shell[data-theme="dark"] > nav.bottom-island {
        background: color-mix(in srgb, #2b2525 94%, transparent) !important;
      }

      /* Логотип: чуть крупнее, без внутреннего геометрического узора */
      .shell[data-theme] .brand .mark {
        flex: 0 0 58px !important;
        width: 58px !important;
        min-width: 58px !important;
        height: 58px !important;
        background: var(--surface) !important;
        border: 1.5px solid var(--accent) !important;
        box-shadow: 0 5px 16px color-mix(in srgb, var(--accent) 18%, transparent) !important;
      }

      .shell[data-theme] .brand .mark::before,
      .shell[data-theme] .brand .mark::after,
      .shell[data-theme] .mark-ornament {
        display: none !important;
        content: none !important;
      }

      .shell[data-theme] .brand .mark-letter {
        display: block;
        position: relative;
        z-index: 1;
        color: var(--accent-strong);
        font-size: 43px !important;
        line-height: 1;
        text-shadow: none !important;
      }

      /* Золотое имя выбранного участника */
      .shell[data-theme] .member-name-special {
        display: inline-flex !important;
        align-items: center !important;
        flex-wrap: nowrap !important;
        gap: 3px !important;
        max-width: 100% !important;
        min-width: 0 !important;
        overflow: visible !important;
        white-space: nowrap !important;
        vertical-align: middle;
      }

      .shell[data-theme] .member-name-special .member-name-text {
        flex: 0 1 auto !important;
        min-width: 0 !important;
        max-width: none !important;
        overflow: visible !important;
        color: #C99A32 !important;
        font-weight: 800 !important;
        text-shadow: 0 1px 7px rgba(201,154,50,0.22);
        letter-spacing: -0.25px;
        text-overflow: clip !important;
      }

      .shell[data-theme] .member-name-special .member-name-crescent {
        flex: 0 0 auto !important;
        color: #C99A32 !important;
        font-size: 14px !important;
        line-height: 1 !important;
      }

      .shell[data-theme] .member-name-special .member-name-arabic {
        flex: 0 0 auto !important;
        color: #C99A32 !important;
        font-size: 11px !important;
        font-weight: 800 !important;
        line-height: 1.1 !important;
        white-space: nowrap !important;
      }

      .shell[data-theme] .posttop .post-author-meta > b .member-name-special {
        max-width: 100% !important;
        gap: 3px !important;
      }

      .shell[data-theme] .posttop .post-author-meta > b .member-name-special .member-name-text {
        font-size: 12.5px !important;
      }

      .shell[data-theme] .comment-author-line > strong .member-name-special .member-name-text {
        font-size: 12px !important;
      }

      @media (max-width: 380px) {
        .shell[data-theme] .posttop .post-author-meta > b .member-name-special .member-name-text {
          font-size: 11.5px !important;
          letter-spacing: -0.4px;
        }
        .shell[data-theme] .member-name-special .member-name-arabic {
          font-size: 10px !important;
        }
      }

      /* Орнаменты только на публикациях выбранного пользователя */
      .shell[data-theme] .post.post-moon-member {
        position: relative;
        isolation: isolate;
        border-color: color-mix(in srgb, #C99A32 34%, var(--line));
      }

      .shell[data-theme] .post.post-moon-member::before,
      .shell[data-theme] .post.post-moon-member::after {
        content: '';
        position: absolute;
        z-index: 2;
        top: 62px;
        bottom: 58px;
        width: 9px;
        opacity: 0.26;
        pointer-events: none;
        background:
          radial-gradient(ellipse at center, #C99A32 0 1px, transparent 1.6px) center top / 7px 17px repeat-y,
          linear-gradient(90deg, transparent 45%, color-mix(in srgb, #C99A32 60%, transparent) 50%, transparent 58%) center / 7px 100% no-repeat;
      }

      .shell[data-theme] .post.post-moon-member::before {
        left: 4px;
        border-radius: 50% 0 0 50%;
      }

      .shell[data-theme] .post.post-moon-member::after {
        right: 4px;
        border-radius: 0 50% 50% 0;
      }

      /* Машинописная типографика публикаций */
      .shell[data-theme] .post .copy {
        padding: 14px 21px 16px !important;
        color: var(--ink) !important;
        font-family: 'Courier New', 'Courier Prime', 'Liberation Mono', monospace !important;
        font-size: 15px !important;
        font-weight: 500;
        line-height: 1.72 !important;
        letter-spacing: 0.12px;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        text-shadow: 0 0.2px 0 currentColor;
      }

      .shell[data-theme="dark"] .post .copy {
        color: #eee2d3 !important;
      }

      /* Кнопка админки расположена выше нижней панели */
      .shell[data-theme] > .admin {
        position: fixed !important;
        right: max(18px, calc((100vw - 520px) / 2 + 18px)) !important;
        bottom: calc(96px + env(safe-area-inset-bottom)) !important;
        z-index: 10020 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 44px !important;
        height: 44px !important;
        min-width: 44px !important;
        min-height: 44px !important;
        padding: 0 !important;
        border: 1px solid color-mix(in srgb, var(--accent) 58%, var(--line)) !important;
        border-radius: 50% !important;
        background: var(--surface) !important;
        color: var(--accent-strong) !important;
        box-shadow: 0 6px 20px rgba(30, 20, 15, 0.18) !important;
      }

      .shell[data-theme] > .admin svg {
        display: block;
        width: 19px;
        height: 19px;
      }

      /* Имя полностью помещается: арабская подпись и полумесяц на второй строке */
      .shell[data-theme] .post-author-meta.special-post-author-meta {
        overflow: visible !important;
      }

      .shell[data-theme] .special-post-author-meta > small {
        display: none !important;
      }

      .shell[data-theme] .posttop .post-author-meta > b.special-author-name {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        overflow: visible !important;
        text-overflow: clip !important;
        white-space: normal !important;
        line-height: 1.15 !important;
      }

      .shell[data-theme] .special-author-name > .member-name-special {
        display: inline-grid !important;
        grid-template-columns: auto auto;
        grid-template-rows: auto auto;
        justify-content: start;
        justify-items: start;
        align-items: center;
        gap: 1px 4px !important;
        width: max-content;
        max-width: 100% !important;
        min-width: 0 !important;
        overflow: visible !important;
        white-space: normal !important;
        vertical-align: middle;
      }

      .shell[data-theme] .special-author-name .member-name-text {
        grid-column: 1 / -1;
        grid-row: 1;
        display: block !important;
        max-width: 100% !important;
        min-width: 0 !important;
        overflow: visible !important;
        white-space: normal !important;
        overflow-wrap: normal !important;
        color: #C99A32 !important;
        font-size: 12px !important;
        font-weight: 800 !important;
        line-height: 1.15 !important;
        letter-spacing: -0.3px !important;
        text-overflow: clip !important;
      }

      .shell[data-theme] .special-author-name .member-name-crescent {
        grid-column: 1;
        grid-row: 2;
        color: #C99A32 !important;
        font-size: 12px !important;
        line-height: 1 !important;
      }

      .shell[data-theme] .special-author-name .member-name-arabic {
        grid-column: 2;
        grid-row: 2;
        color: #C99A32 !important;
        font-size: 10px !important;
        font-weight: 800 !important;
        line-height: 1.1 !important;
        white-space: nowrap !important;
      }

      .shell[data-theme] .comment-author-line > strong.special-author-name {
        display: block !important;
        flex: 0 0 100% !important;
        width: 100% !important;
        max-width: 100% !important;
        overflow: visible !important;
        text-overflow: clip !important;
        white-space: normal !important;
      }

      .shell[data-theme] .comment-author-line > strong.special-author-name + small {
        margin-top: 1px;
      }

      @media (max-width: 380px) {
        .shell[data-theme] .posttop .post-author-meta > b.special-author-name,
        .shell[data-theme] .comment-author-line > strong.special-author-name {
          font-size: 11px !important;
        }
        .shell[data-theme] .special-author-name .member-name-text {
          font-size: 11px !important;
          letter-spacing: -0.35px !important;
        }
      }

    `}</style>

      {/* Заставка первоначальной загрузки приложения */}
      {isAppLoading && (
        <div
          className="launch-splash"
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999999,
            width: '100%',
            height: '100%',
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
            padding: '24px',
            paddingTop: 'max(24px, env(safe-area-inset-top))',
            paddingBottom: 'max(24px, env(safe-area-inset-bottom))',
            background: 'var(--app-background, var(--tg-theme-bg-color, #f3eee5))',
            color: 'var(--ink, #6f5c46)',
            overflow: 'hidden'
          }}
        >
          <style>
            {`
              @keyframes tusbihunLogoPulse {
                0%, 100% {
                  transform: scale(1);
                  opacity: 1;
                }
                50% {
                  transform: scale(1.055);
                  opacity: 0.84;
                }
              }

              @keyframes tusbihunSpinner {
                to {
                  transform: rotate(360deg);
                }
              }

              @keyframes tusbihunTextFade {
                0%, 100% {
                  opacity: 0.55;
                }
                50% {
                  opacity: 1;
                }
              }

              @keyframes tusbihunBar {
                0% {
                  transform: translateX(-120%);
                }
                100% {
                  transform: translateX(250%);
                }
              }
            `}
          </style>

          {/* Арабская буква по центру */}
          <div
            style={{
              width: 112,
              height: 112,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 32,
              background: 'var(--surface, rgba(255, 255, 255, 0.72))',
              border: '1px solid var(--line, rgba(120, 97, 68, 0.12))',
              boxShadow: '0 14px 40px rgba(80, 60, 35, 0.10)',
              color: 'var(--accent-strong, #88745b)',
              fontFamily: '"Noto Naskh Arabic", "Amiri", Georgia, serif',
              fontSize: 76,
              lineHeight: 1,
              animation: 'tusbihunLogoPulse 2.2s ease-in-out infinite'
            }}
          >
            ت
          </div>

          {/* Название приложения */}
          <h1
            style={{
              margin: '28px 0 8px',
              color: 'var(--ink, #6f5c46)',
              fontFamily: 'Georgia, serif',
              fontSize: 23,
              fontWeight: 600,
              letterSpacing: 0.2,
              textAlign: 'center'
            }}
          >
            Тусбихун аля хайр
          </h1>

          <p
            style={{
              margin: 0,
              color: 'var(--muted, #97866f)',
              fontSize: 14,
              textAlign: 'center',
              animation: 'tusbihunTextFade 2s ease-in-out infinite'
            }}
          >
            Подготавливаем пространство…
          </p>

          {/* Круговой индикатор загрузки */}
          <div
            aria-hidden="true"
            style={{
              width: 34,
              height: 34,
              marginTop: 30,
              borderRadius: '50%',
              border: '3px solid var(--line, rgba(136, 116, 91, 0.18))',
              borderTopColor: 'var(--accent-strong, #88745b)',
              boxSizing: 'border-box',
              animation: 'tusbihunSpinner 0.9s linear infinite'
            }}
          />

          {/* Нижняя подпись */}
          <div
            style={{
              position: 'absolute',
              left: 20,
              right: 20,
              bottom: 'max(28px, env(safe-area-inset-bottom))',
              color: 'var(--muted, #a99b87)',
              fontSize: 10,
              letterSpacing: 2,
              textAlign: 'center'
            }}
          >
            ПРОСТРАНСТВО СЛОВ И СМЫСЛОВ
          </div>
        </div>
      )}

      <header>
        <svg className="header-flourish" viewBox="0 0 220 92" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" opacity="0.62">
            <path d="M218 88 C185 70 182 38 151 16 C137 6 120 5 105 13" />
            <path d="M193 75 C177 61 171 43 159 29 C148 17 137 15 126 18" />
            <path d="M178 63 C190 48 190 34 180 24 C168 12 156 14 150 25 C144 36 151 45 163 45 C172 44 175 37 171 31" />
            <path d="M151 17 C144 8 133 6 125 10 C117 14 118 23 126 28 C134 32 141 26 137 20" />
            <path d="M201 82 C200 67 210 58 219 55" />
            <path d="M184 69 C170 71 163 81 164 90 C178 91 187 84 184 69Z" />
            <path d="M159 45 C146 43 138 49 136 59 C149 64 159 58 159 45Z" />
            <path d="M126 19 C115 13 105 16 101 26 C112 34 123 30 126 19Z" />
            <path d="M214 54 C202 49 194 54 192 64 C204 70 214 65 214 54Z" />
          </g>
        </svg>
        <div className="brand">
          <span className="mark" lang="ar" dir="rtl">
            <span className="mark-letter">ت</span>
          </span>
          <div>
            <b>Тусбихун аля хайр</b>
            <small>пространство слов и смыслов</small>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            className="theme-toggle"
            onClick={() => setTheme(current => current === 'light' ? 'dark' : 'light')}
            aria-label={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}
            title={theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button className="bare" aria-label="Уведомления">
            <Bell />
          </button>
        </div>
      </header>

      <main>

        {tab === 'Лента' && (
          <>
            <div className="heading">
              <div>
                <small>СЕГОДНЯ В СООБЩЕСТВЕ</small>
                <h2>Лента</h2>
              </div>

              <button
                className="outline"
                onClick={() => setTab('Создать')}
              >
                <Plus size={15} /> Написать
              </button>
            </div>

            {publishSuccess && (
              <p style={{ color: 'green' }}>
                {publishSuccess}
              </p>
            )}
          </>
        )}

        {tab === 'Поиск' && (
          <>
            <div className="heading">
              <div>
                <small>НАЙТИ СВОЁ</small>
                <h2>Поиск</h2>
              </div>
            </div>

            <div className="search">
              <Search />
              <input
                placeholder="Автор, книга или слова..."
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
            </div>
          </>
        )}

        {(tab === 'Лента' || tab === 'Поиск') && (
          <>
            <div className="chips">
              {[
                'Все', 'Поэзия', 'Проза', 'Цитаты',
                'Мысли', 'Любовь', 'Философия', 'Литература'
              ].map(c => (
                <button
                  className={cat === c ? 'chip active' : 'chip'}
                  onClick={() => setCat(c)}
                  key={c}
                >
                  {c}
                </button>
              ))}
            </div>

            {feedLoading && (
              <p className="hint">Загружаем публикации...</p>
            )}

            {feedError && (
              <p style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                Ошибка загрузки ленты: {feedError}
              </p>
            )}

            {likeError && (
              <p style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                {likeError}
              </p>
            )}

            {bookmarkError && (
              <p style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                {bookmarkError}
              </p>
            )}

            {postActionError && (
              <p style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                {postActionError}
              </p>
            )}

            {postActionSuccess && (
              <p style={{ color: 'green' }}>
                {postActionSuccess}
              </p>
            )}

            {!feedLoading && !feedError && shown.length === 0 && (
              <div className="empty">
                <BookOpen />
                <b>Пока нет публикаций</b>
                <p>Стань первым, кто поделится своей мыслью!</p>

                <button
                  className="primary"
                  onClick={() => setTab('Создать')}
                >
                  <Plus size={16} /> Написать публикацию
                </button>
              </div>
            )}

            <div className="feed">
              {shown.map(renderPostCard)}
            </div>
          </>
        )}

        {tab === 'Создать' && (
          <section className="panel">
            <small>ТВОИ СЛОВА</small>
            <h2>Новая публикация</h2>

            <p className="hint">
              Автор: <strong>
                {renderMemberName(
                  profile?.display_name ||
                  [profile?.first_name, profile?.last_name]
                    .filter(Boolean)
                    .join(' ') ||
                  (profile?.username ? `@${profile.username}` : '') ||
                  telegramName ||
                  'Загружаем профиль...'
                )}
              </strong>
            </p>

            <section className="post-composer-card" aria-label="Поле для новой публикации">
              <div className="post-composer-heading">
                <div>
                  <span className="composer-caption">ТВОЯ МЫСЛЬ, ТВОИ СЛОВА</span>
                  <span className="post-composer-subtitle">Пусть здесь останется что-то важное</span>
                </div>
                <span className="post-composer-emblem" aria-hidden="true">
                  <Pencil size={18} />
                </span>
              </div>
              <label className="post-composer-label" htmlFor="post-composer-text">
                <textarea
                  id="post-composer-text"
                  className="post-composer-input"
                  rows={7}
                  value={draft}
                  onChange={e => setDraft(e.target.value)}
                  placeholder="Напиши стихотворение, мысль или цитату..."
                  maxLength={5000}
                />
              </label>
              <div className="composer-footer post-composer-footer">
                <span className="composer-counter">Только твои слова</span>
                <span className="composer-counter">{draft.length} / 5000</span>
              </div>
            </section>

            <div className="uploadarea">
              <label className="uploadbutton">
                <ImagePlus size={18} />
                {draftImage ? 'Выбрать другое фото' : 'Добавить фотографию'}

                <input
                  className="fileinput"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={e => {
                    choosePhoto(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>

              {photo && (
                <div className="previewwrap">
                  <img
                    src={photo}
                    alt="Предпросмотр публикации"
                  />

                  <button
                    className="removephoto"
                    onClick={removeDraftPhoto}
                    aria-label="Удалить фотографию"
                    disabled={publishing}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}

              <p className="hint">
                JPG, PNG или WebP. Максимальный размер — 10 МБ.
                Фотография будет сохранена в Supabase Storage.
              </p>
            </div>

            {publishError && (
              <p style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                {publishError}
              </p>
            )}

            <button
              className="primary"
              disabled={publishing || !draft.trim() || profileLoading || !profile}
              onClick={publish}
            >
              <Send size={16} />
              {publishing ? 'Публикуем...' : 'Опубликовать'}
            </button>
          </section>
        )}

        {tab === 'Подборки' && (
          <section className="panel">
            <small>СОХРАНЯЙ ВАЖНОЕ</small>
            <h2>Твои подборки</h2>

            <p className="hint">
              Здесь находятся публикации, которые ты сохранил.
            </p>

            {feedLoading && (
              <p className="hint">Загружаем сохранённые публикации...</p>
            )}

            {bookmarkError && (
              <p style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                {bookmarkError}
              </p>
            )}

            {!feedLoading && savedPosts.length === 0 && (
              <div className="empty">
                <Bookmark />
                <b>Пока ничего не сохранено</b>
                <p>
                  Возвращайся в ленту и нажимай «Сохранить»
                  под понравившимися публикациями.
                </p>

                <button
                  className="primary"
                  onClick={() => setTab('Лента')}
                >
                  <BookOpen size={16} />
                  Открыть ленту
                </button>
              </div>
            )}

            <div className="feed">
              {savedPosts.map(renderPostCard)}
            </div>
          </section>
        )}

        {tab === 'Профиль' && (
          <section className="panel center">
            <small>ТВОЁ ПРОСТРАНСТВО</small>

            <div>
              {avatarPreview || profile?.avatar_url ? (
                <img
                  src={avatarPreview || profile?.avatar_url || ''}
                  alt="Фото профиля"
                  style={{
                    width: 120,
                    height: 120,
                    borderRadius: '50%',
                    objectFit: 'cover',
                    margin: '20px auto',
                    display: 'block'
                  }}
                />
              ) : (
                <div className="profilemark">ت</div>
              )}
            </div>

            {profile && (
              <>
                <label className="uploadbutton">
                  <ImagePlus size={18} />
                  {avatarFile
                    ? 'Выбрать другое фото'
                    : 'Изменить фотографию'}

                  <input
                    className="fileinput"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={avatarSaving}
                    onChange={e => {
                      chooseAvatar(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>

                <p className="hint">
                  JPG, PNG или WebP. Максимум 5 МБ.
                </p>

                {avatarFile && (
                  <div>
                    <button
                      className="primary"
                      onClick={saveAvatar}
                      disabled={avatarSaving}
                    >
                      <Save size={16} />
                      {avatarSaving ? 'Загружаем...' : 'Сохранить фотографию'}
                    </button>

                    <button
                      className="outline"
                      onClick={cancelAvatar}
                      disabled={avatarSaving}
                    >
                      Отмена
                    </button>
                  </div>
                )}

                {avatarError && (
                  <p style={{ color: '#b42318' }}>
                    {avatarError}
                  </p>
                )}

                {avatarSuccess && (
                  <p style={{ color: 'green' }}>
                    {avatarSuccess}
                  </p>
                )}
              </>
            )}

            {!isEditing ? (
              <>
                <h2>
                  {renderMemberName(
                    profile?.display_name ||
                    [profile?.first_name, profile?.last_name]
                      .filter(Boolean)
                      .join(' ') ||
                    'Мой профиль'
                  )}
                </h2>

                <p>
                  {profile?.username
                    ? `@${profile.username}`
                    : telegramName || 'Имя пока не получено'}
                </p>

                {profile?.bio && <p>{profile.bio}</p>}

                {profile && (
                  <>
                    <p>Роль: {profile.role}</p>

                    <button
                      className="primary"
                      onClick={startEditing}
                    >
                      <Pencil size={16} />
                      Редактировать профиль
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <h2>Редактирование профиля</h2>

                <label>
                  Отображаемое имя
                  <input
                    value={editDisplayName}
                    onChange={e => setEditDisplayName(e.target.value)}
                    placeholder="Твоё имя или псевдоним"
                    maxLength={60}
                  />
                </label>

                <label>
                  О себе
                  <textarea
                    className="profile-bio-input"
                    rows={4}
                    value={editBio}
                    onChange={e => setEditBio(e.target.value)}
                    placeholder="Расскажи немного о себе..."
                    maxLength={300}
                  />
                </label>

                <p className="hint">
                  {editBio.length}/300 символов
                </p>

                <button
                  className="primary"
                  disabled={profileSaving || !editDisplayName.trim()}
                  onClick={saveProfile}
                >
                  <Save size={16} />
                  {profileSaving ? 'Сохраняем...' : 'Сохранить'}
                </button>

                <button
                  className="outline"
                  disabled={profileSaving}
                  onClick={() => {
                    setIsEditing(false);
                    setProfileSaveError('');
                  }}
                >
                  Отмена
                </button>

                {profileSaveError && (
                  <p style={{ color: '#b42318' }}>
                    {profileSaveError}
                  </p>
                )}
              </>
            )}

            {profileLoading && <p>Загружаем профиль...</p>}

            {profileError && (
              <div style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                <b>Ошибка загрузки профиля</b>
                <p>{profileError}</p>
              </div>
            )}

            <p>Рады видеть тебя в Тусбихун аля хайр!</p>
          </section>
        )}

        {tab === 'Админ' && (
          <section className="panel">
            {!isAdmin ? (
              <>
                <h2>Доступ запрещён</h2>
                <p className="hint">
                  Эта страница доступна только администраторам сообщества.
                </p>

                <button
                  className="outline"
                  onClick={() => setTab('Лента')}
                >
                  Вернуться в ленту
                </button>
              </>
            ) : (
              <>
                <small>УПРАВЛЕНИЕ СООБЩЕСТВОМ</small>

                <h2>
                  <ShieldCheck size={24} />
                  Панель администратора
                </h2>

                <p className="hint">
                  Твоя роль: <strong>{profile?.role}</strong>
                </p>

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 10,
                  margin: '18px 0'
                }}>
                  <div style={{
                    padding: 14,
                    borderRadius: 12,
                    background: 'rgba(0,0,0,0.04)'
                  }}>
                    <Users size={20} />
                    <p style={{ margin: '8px 0 0' }}>
                      Участников
                    </p>
                    <strong style={{ fontSize: 22 }}>
                      {adminMembers.length}
                    </strong>
                  </div>

                  <div style={{
                    padding: 14,
                    borderRadius: 12,
                    background: 'rgba(0,0,0,0.04)'
                  }}>
                    <BookOpen size={20} />
                    <p style={{ margin: '8px 0 0' }}>
                      Публикаций
                    </p>
                    <strong style={{ fontSize: 22 }}>
                      {posts.length}
                    </strong>
                  </div>
                </div>

                {adminMessage && (
                  <p style={{
                    color: 'green',
                    overflowWrap: 'anywhere'
                  }}>
                    {adminMessage}
                  </p>
                )}

                {adminError && (
                  <p style={{
                    color: '#b42318',
                    overflowWrap: 'anywhere'
                  }}>
                    {adminError}
                  </p>
                )}

                <div style={{ marginTop: 24 }}>
                  <div className="heading">
                    <div>
                      <small>ПОЛЬЗОВАТЕЛИ СООБЩЕСТВА</small>
                      <h2>Участники</h2>
                    </div>

                    <button
                      className="outline"
                      onClick={() => void refreshAdminMembers()}
                      disabled={adminMembersLoading}
                    >
                      <RefreshCw size={15} />
                      {adminMembersLoading ? 'Загружаем...' : 'Обновить'}
                    </button>
                  </div>

                  <input
                    value={memberSearch}
                    onChange={e => setMemberSearch(e.target.value)}
                    placeholder="Поиск участника..."
                    style={{
                      width: '100%',
                      marginBottom: 14
                    }}
                  />

                  {adminMembersLoading && (
                    <p className="hint">Загружаем участников...</p>
                  )}

                  {!adminMembersLoading && filteredAdminMembers.length === 0 && (
                    <div className="empty">
                      <Users />
                      <b>Участники не найдены</b>
                    </div>
                  )}

                  <div style={{
                    display: 'grid',
                    gap: 12
                  }}>
                    {filteredAdminMembers.map(member => {
                      const blocked = isBlockedStatus(member.status);

                      const isProtected =
                        member.id === profile?.id ||
                        member.role === 'SUPER_ADMIN';

                      const isBusy = memberActionId === member.id;

                      const pendingAction =
                        memberAction?.userId === member.id
                          ? memberAction.action
                          : null;

                      return (
                        <div
                          key={member.id}
                          style={{
                            padding: 12,
                            border: '1px solid rgba(0,0,0,0.10)',
                            borderRadius: 12
                          }}
                        >
                          <div style={{
                            display: 'flex',
                            gap: 10,
                            alignItems: 'center'
                          }}>
                            {member.avatar_url ? (
                              <img
                                src={member.avatar_url}
                                alt=""
                                style={{
                                  width: 42,
                                  height: 42,
                                  borderRadius: '50%',
                                  objectFit: 'cover',
                                  flexShrink: 0
                                }}
                              />
                            ) : (
                              <div
                                className="avatar"
                                style={{
                                  width: 42,
                                  height: 42,
                                  minWidth: 42,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}
                              >
                                {memberDisplayName(member)[0] || 'У'}
                              </div>
                            )}

                            <div style={{
                              minWidth: 0,
                              flex: 1
                            }}>
                              <strong style={{
                                display: 'block',
                                overflowWrap: 'anywhere'
                              }}>
                                {renderMemberName(memberDisplayName(member))}
                              </strong>

                              <small className="hint">
                                {member.username
                                  ? `@${member.username}`
                                  : 'Без username'}
                              </small>
                            </div>
                          </div>

                          <div style={{
                            display: 'flex',
                            gap: 8,
                            flexWrap: 'wrap',
                            marginTop: 10
                          }}>
                            <span className="chip">
                              {member.role}
                            </span>

                            <span className="chip">
                              {blocked ? 'Заблокирован' : 'Активен'}
                            </span>
                          </div>

                          {isProtected ? (
                            <p className="hint" style={{ marginBottom: 0 }}>
                              {member.role === 'SUPER_ADMIN'
                                ? 'Главный администратор защищён.'
                                : 'Это твой аккаунт.'}
                            </p>
                          ) : (
                            <>
                              {pendingAction && (
                                <div style={{
                                  marginTop: 12,
                                  padding: 10,
                                  borderRadius: 8,
                                  background: 'rgba(0,0,0,0.04)'
                                }}>
                                  <strong>
                                    {pendingAction === 'block'
                                      ? 'Заблокировать этого участника?'
                                      : 'Разблокировать этого участника?'}
                                  </strong>

                                  <div style={{
                                    display: 'flex',
                                    gap: 8,
                                    marginTop: 10,
                                    flexWrap: 'wrap'
                                  }}>
                                    <button
                                      className="primary"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void changeMemberStatus(
                                          member.id,
                                          pendingAction
                                        )
                                      }
                                    >
                                      {isBusy
                                        ? 'Выполняем...'
                                        : 'Подтвердить'}
                                    </button>

                                    <button
                                      className="outline"
                                      disabled={isBusy}
                                      onClick={() => setMemberAction(null)}
                                    >
                                      Отмена
                                    </button>
                                  </div>
                                </div>
                              )}

                              {!pendingAction && (
                                <button
                                  className="outline"
                                  style={{ marginTop: 12 }}
                                  disabled={isBusy}
                                  onClick={() => {
                                    setAdminError('');
                                    setMemberAction({
                                      userId: member.id,
                                      action: blocked ? 'unblock' : 'block'
                                    });
                                  }}
                                >
                                  {blocked ? (
                                    <>
                                      <CheckCircle size={15} />
                                      Разблокировать
                                    </>
                                  ) : (
                                    <>
                                      <Ban size={15} />
                                      Заблокировать
                                    </>
                                  )}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div style={{ marginTop: 30 }}>
                  <div className="heading">
                    <div>
                      <small>КОНТРОЛЬ КОНТЕНТА</small>
                      <h2>Модерация публикаций</h2>
                    </div>
                  </div>

                  {posts.length === 0 ? (
                    <div className="empty">
                      <BookOpen />
                      <b>Публикаций пока нет</b>
                    </div>
                  ) : (
                    <div style={{
                      display: 'grid',
                      gap: 12
                    }}>
                      {posts.map(post => (
                        <div
                          key={post.id}
                          style={{
                            border: '1px solid rgba(0,0,0,0.10)',
                            padding: 12,
                            borderRadius: 12
                          }}
                        >
                          <div style={{
                            display: 'flex',
                            gap: 9,
                            alignItems: 'center'
                          }}>
                            {post.authorAvatar ? (
                              <img
                                src={post.authorAvatar}
                                alt=""
                                style={{
                                  width: 34,
                                  height: 34,
                                  borderRadius: '50%',
                                  objectFit: 'cover'
                                }}
                              />
                            ) : (
                              <span className="avatar">
                                {post.author[0] || 'У'}
                              </span>
                            )}

                            <div style={{ minWidth: 0 }}>
                              <strong>{renderMemberName(post.author)}</strong>
                              <small style={{ display: 'block' }}>
                                {post.category}
                              </small>
                            </div>
                          </div>

                          {post.image && (
                            <img
                              src={post.image}
                              alt="Фотография публикации"
                              style={{
                                width: '100%',
                                maxHeight: 220,
                                objectFit: 'cover',
                                borderRadius: 10,
                                marginTop: 10
                              }}
                            />
                          )}

                          <p style={{
                            whiteSpace: 'pre-wrap',
                            overflowWrap: 'anywhere'
                          }}>
                            {post.text.length > 350
                              ? `${post.text.slice(0, 350)}...`
                              : post.text}
                          </p>

                          <small className="hint">
                            Лайков: {post.likes} · Комментариев: {post.comments}
                          </small>

                          {confirmAdminPostId === post.id ? (
                            <div style={{
                              marginTop: 12,
                              padding: 10,
                              borderRadius: 8,
                              background: 'rgba(180,35,24,0.07)'
                            }}>
                              <strong>Удалить эту публикацию?</strong>

                              <p className="hint">
                                Публикация, её лайки, комментарии и сохранения будут удалены.
                              </p>

                              <div style={{
                                display: 'flex',
                                gap: 8,
                                flexWrap: 'wrap'
                              }}>
                                <button
                                  className="primary"
                                  disabled={adminDeletingPostId === post.id}
                                  onClick={() => void adminDeletePost(post.id)}
                                >
                                  <Trash2 size={15} />
                                  {adminDeletingPostId === post.id
                                    ? 'Удаляем...'
                                    : 'Да, удалить'}
                                </button>

                                <button
                                  className="outline"
                                  disabled={adminDeletingPostId === post.id}
                                  onClick={() => setConfirmAdminPostId(null)}
                                >
                                  Отмена
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              className="outline"
                              style={{ marginTop: 10 }}
                              onClick={() => {
                                setConfirmAdminPostId(post.id);
                                setAdminError('');
                                setAdminMessage('');
                              }}
                              disabled={adminDeletingPostId !== null}
                            >
                              <Trash2 size={15} />
                              Удалить публикацию
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        )}
      </main>

      <nav className="bottom-island" aria-label="Основная навигация">
        {([
          { t: 'Лента' as Tab, I: House },
          { t: 'Поиск' as Tab, I: Search },
          { t: 'Создать' as Tab, I: Plus },
          { t: 'Подборки' as Tab, I: BookmarkCheck },
          { t: 'Профиль' as Tab, I: CircleUserRound }
        ]).map(({ t, I }) => (
          <button
            className={`nav-item ${tab === t ? 'selected' : ''} ${t === 'Создать' ? 'nav-create' : ''}`}
            data-tab={t}
            aria-label={t}
            aria-current={tab === t ? 'page' : undefined}
            key={t}
            onClick={() => setTab(t)}
          >
            <I size={t === 'Создать' ? 23 : 21} strokeWidth={1.8} />
            <span>{t}</span>
          </button>
        ))}
      </nav>

      {/* Кнопка администратора видна только администраторам */}
      {isAdmin && (
        <button
          className="admin"
          title="Панель администратора"
          onClick={() => {
            setAdminError('');
            setAdminMessage('');
            setTab('Админ');
          }}
        >
          <ShieldCheck size={17} />
        </button>
      )}

      <footer>ТУСБИХУН АЛЯ ХАЙР · ПРОТОТИП 0.2</footer>
    </div>
  );
}
