import { useEffect, useState } from 'react';
import { verifyTelegramUser } from './telegram-auth';
import { supabase } from './lib/supabase';
import {
  BookOpen, Search, Plus, Bookmark, UserRound, Heart,
  MessageCircle, ShieldCheck, Bell, MoreHorizontal, X,
  Send, Sparkles, ImagePlus, Trash2, Pencil, Save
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
  image?: string;
};

type Profile = {
  id: string;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  role: string;
  display_name: string | null;
  bio: string | null;
};

type Tab =
  | 'Лента'
  | 'Поиск'
  | 'Создать'
  | 'Подборки'
  | 'Профиль'
  | 'Админ';

const allowedImageTypes = [
  'image/jpeg',
  'image/png',
  'image/webp'
];

export default function App() {
  const [tab, setTab] = useState<Tab>('Лента');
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

  const [draftImage, setDraftImage] = useState<File | null>(null);
  const [photo, setPhoto] = useState<string | undefined>();
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [publishSuccess, setPublishSuccess] = useState('');

  const [notice, setNotice] = useState(true);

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

  // Авторизация и загрузка профиля и публикаций
  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      setProfileLoading(true);
      setFeedLoading(true);
      setProfileError('');
      setFeedError('');
      setLikeError('');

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
              'id, username, first_name, last_name, avatar_url, role, display_name, bio'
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

        // Загружаем настоящую ленту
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

        // Загружаем все лайки, чтобы показать счётчик и отметить
        // публикации, которым текущий пользователь уже поставил лайк.
        const { data: likesData, error: likesQueryError } = await client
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
          likeCounts.set(postId, (likeCounts.get(postId) ?? 0) + 1);

          if (likeItem.user_id === userId) {
            likedPostIds.add(postId);
          }
        }

        const loadedPosts: Post[] = (postsData ?? []).map(
          (item: any) => ({
            id: String(item.id),
            userId: item.user_id,
            text: item.content,
            author: item.author_name || 'Участник',
            authorAvatar: item.author_avatar_url ?? null,
            category: item.category || 'Мысли',
            likes: likeCounts.get(String(item.id)) ?? 0,
            comments: 0,
            liked: likedPostIds.has(String(item.id)),
            image: item.image_url ?? undefined
          })
        );

        setPosts(loadedPosts);
        console.log('ЛЕНТА И ЛАЙКИ УСПЕШНО ЗАГРУЖЕНЫ');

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

  // Сохранение имени и описания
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
          'id, username, first_name, last_name, avatar_url, role, display_name, bio'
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
          'id, username, first_name, last_name, avatar_url, role, display_name, bio'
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

  // Удаление выбранной фотографии
  const removeDraftPhoto = () => {
    setDraftImage(null);
    setPhoto(undefined);
  };

  // Публикация текста и фотографии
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

      // Имя автора автоматически берётся из профиля
      const authorName =
        profile.display_name?.trim() ||
        [profile.first_name, profile.last_name]
          .filter(Boolean)
          .join(' ') ||
        (profile.username ? `@${profile.username}` : '') ||
        telegramName ||
        'Участник';

      // Аватар автора берётся из профиля
      const authorAvatar = profile.avatar_url ?? null;

      let imageUrl: string | null = null;

      // Загружаем выбранную фотографию в Supabase Storage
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

        // Получаем публичную ссылку
        const { data: urlData } = client.storage
          .from('post-images')
          .getPublicUrl(filePath);

        imageUrl = urlData.publicUrl;
      }

      // Сохраняем публикацию в таблицу posts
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

      // Создаём публикацию для отображения в ленте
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
        image: data.image_url ?? undefined
      };

      setPosts(current => [newPost, ...current]);

      // Файл теперь привязан к сохранённой публикации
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

      // Удаляем загруженный файл, если публикация не сохранилась
      if (uploadedPath && client) {
        const { error: cleanupError } = await client.storage
          .from('post-images')
          .remove([uploadedPath]);

        if (cleanupError) {
          console.error('ОШИБКА УДАЛЕНИЯ ВРЕМЕННОГО ФАЙЛА:', cleanupError);
        }
      }

    } finally {
      setPublishing(false);
    }
  };

  // Сохраняем лайк в Supabase или удаляем его при повторном нажатии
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
      setLikingPosts(current => current.filter(postId => postId !== id));
    }
  };

  const shown = posts.filter(
    p =>
      (cat === 'Все' || p.category === cat) &&
      (tab !== 'Поиск' ||
        (p.text + p.author)
          .toLowerCase()
          .includes(query.toLowerCase()))
  );

  return (
    <div className="shell">
      <header>
        <div className="brand">
          <span className="mark"><BookOpen /></span>
          <div>
            <b>Тусбихун аля хайр</b>
            <small>пространство слов и смыслов</small>
          </div>
        </div>
        <button className="bare"><Bell /></button>
      </header>

      <main>
        {notice && (
          <div className="notice">
            <Sparkles size={16} />
            Место, где мысли обретают форму.
            <button onClick={() => setNotice(false)}>
              <X size={15} />
            </button>
          </div>
        )}

        {tab === 'Лента' && (
          <>
            <section className="hero">
              <small>ЛИТЕРАТУРНОЕ СООБЩЕСТВО</small>
              <h1>Слова, которые<br /><i>остаются.</i></h1>
              <p>Читай, сохраняй и делись тем, что трогает душу.</p>
            </section>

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
              <p style={{ color: '#b42318', overflowWrap: 'anywhere' }}>
                {likeError}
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
              {shown.map(p => (
                <article className="post" key={p.id}>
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

                    <div>
                      <b>{p.author}</b>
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

                    <button>
                      <MessageCircle size={17} />{p.comments}
                    </button>

                    <button className="save">
                      <Bookmark size={17} />Сохранить
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {tab === 'Создать' && (
          <section className="panel">
            <small>ТВОИ СЛОВА</small>
            <h2>Новая публикация</h2>

            <p className="hint">
              Автор: <strong>
                {profile?.display_name ||
                  [profile?.first_name, profile?.last_name]
                    .filter(Boolean)
                    .join(' ') ||
                  (profile?.username ? `@${profile.username}` : '') ||
                  telegramName ||
                  'Загружаем профиль...'}
              </strong>
            </p>

            <label>
              Текст публикации
              <textarea
                rows={7}
                value={draft}
                onChange={e => setDraft(e.target.value)}
                placeholder="Напиши стихотворение, мысль или цитату..."
              />
            </label>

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
            <div className="empty">
              <Bookmark />
              <b>Твои коллекции появятся здесь</b>
              <p>Собирай любимые строки, стихи и мысли.</p>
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
                  {profile?.display_name ||
                    [profile?.first_name, profile?.last_name]
                      .filter(Boolean)
                      .join(' ') ||
                    'Мой профиль'}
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
            <small>УПРАВЛЕНИЕ СООБЩЕСТВОМ</small>
            <h2><ShieldCheck /> Панель администратора</h2>
            <div className="warning">
              <b>Демонстрационный экран</b>
              <p>
                SUPER_ADMIN ещё не активирован. Реальные права
                назначаются сервером после проверки Telegram initData
                и Telegram ID.
              </p>
            </div>
          </section>
        )}
      </main>

      <nav>
        {([
          { t: 'Лента' as Tab, I: BookOpen },
          { t: 'Поиск' as Tab, I: Search },
          { t: 'Создать' as Tab, I: Plus },
          { t: 'Подборки' as Tab, I: Bookmark },
          { t: 'Профиль' as Tab, I: UserRound }
        ]).map(({ t, I }) => (
          <button
            className={tab === t ? 'selected' : ''}
            key={t}
            onClick={() => setTab(t)}
          >
            <I size={19} />
            <span>{t}</span>
          </button>
        ))}
      </nav>

      <button
        className="admin"
        title="Демо-панель"
        onClick={() => setTab('Админ')}
      >
        <ShieldCheck size={17} />
      </button>

      <footer>ТУСБИХУН АЛЯ ХАЙР · ПРОТОТИП 0.2</footer>
    </div>
  );
}