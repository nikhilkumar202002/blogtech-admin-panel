import mainAxios from './main.service';

/**
 * Converts a base64 data URL into a standard browser File object
 */
export const dataUrlToFile = (dataUrl, filename = 'featured_image.webp') => {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return null;
  try {
    const arr = dataUrl.split(',');
    const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/webp';
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
  } catch (err) {
    console.warn('Could not convert dataUrl to File:', err);
    return null;
  }
};

/**
 * Normalizes blog payload into a strict Laravel-compliant FormData object
 */
export const formatBlogPayload = (blogData) => {
  if (blogData instanceof FormData) return blogData;

  const formData = new FormData();
  const data = blogData || {};

  // 1. Title & Slug
  if (data.title) formData.append('title', String(data.title).trim());
  if (data.slug) formData.append('slug', String(data.slug).trim());

  // 2. Content (required by backend)
  if (data.content) formData.append('content', String(data.content));

  // 3. Excerpt & Description
  const excerpt = data.excerpt || data.description || data.short_description || '';
  if (excerpt) {
    formData.append('excerpt', String(excerpt).trim());
    formData.append('description', String(excerpt).trim());
  }

  // 4. Status (must be lowercase 'published' | 'draft' | 'unpublished')
  const rawStatus = String(data.status || 'published').toLowerCase();
  const validStatus = ['published', 'draft', 'unpublished'].includes(rawStatus) ? rawStatus : 'published';
  formData.append('status', validStatus);

  // 5. Category ID (must be integer ID existing in blog_categories)
  const catId = data.category_id || (typeof data.category === 'object' ? data.category?.id : null);
  if (catId && !isNaN(Number(catId))) {
    formData.append('category_id', String(Number(catId)));
  }

  // 6. Publication Date (YYYY-MM-DD)
  const pubDate = data.published_at || data.publishedAt || '';
  if (pubDate) {
    formData.append('published_at', String(pubDate).split('T')[0]);
  }

  // 7. Featured Image File
  if (data.featured_image instanceof File || data.featured_image instanceof Blob) {
    formData.append('featured_image', data.featured_image);
  } else if (data.image instanceof File || data.image instanceof Blob) {
    formData.append('image', data.image);
  } else if (data.featuredImageFile instanceof File || data.featuredImageFile instanceof Blob) {
    formData.append('featured_image', data.featuredImageFile);
  } else if (data.coverImage && typeof data.coverImage === 'string' && data.coverImage.startsWith('data:')) {
    const file = dataUrlToFile(data.coverImage, 'blog_cover.webp');
    if (file) {
      formData.append('featured_image', file);
    }
  }

  return formData;
};

// 1. GET /admin/blogs - List blogs with search, filters & pagination
export const getBlogs = async (params = {}) => {
  const response = await mainAxios.get('/admin/blogs', { params });
  return response.data;
};

// 2. GET /admin/blogs/:id - Retrieve single blog details
export const getBlog = async (id) => {
  const response = await mainAxios.get(`/admin/blogs/${id}`);
  return response.data;
};

// 3. POST /admin/blogs - Create new blog article
export const createBlog = async (blogData) => {
  const payload = formatBlogPayload(blogData);
  const response = await mainAxios.post('/admin/blogs', payload);
  return response.data;
};

// 4. POST /admin/blogs/:id - Update blog article
export const updateBlog = async (id, blogData) => {
  const payload = formatBlogPayload(blogData);
  const response = await mainAxios.post(`/admin/blogs/${id}`, payload);
  return response.data;
};

// 5. DELETE /admin/blogs/:id - Delete blog article
export const deleteBlog = async (id) => {
  const response = await mainAxios.delete(`/admin/blogs/${id}`);
  return response.data;
};

// 6. Unified Status Updater: Update blog status to 'draft', 'unpublished', or 'published'
// Directly targets /admin/blogs/:id/publish with target status
export const updateBlogStatus = async (id, newStatus) => {
  const normStatus = String(newStatus || 'draft').toLowerCase();
  const body = { status: normStatus, action: normStatus };

  try {
    const response = await mainAxios.post(`/admin/blogs/${id}/publish`, body);
    return response.data;
  } catch (err) {
    if (err?.response?.status === 405) {
      const response = await mainAxios.patch(`/admin/blogs/${id}/publish`, body);
      return response.data;
    }
    // Fallback if backend expects standard blog update endpoint for draft
    if (normStatus === 'draft' && (err?.response?.status === 400 || err?.response?.status === 404 || err?.response?.status === 422)) {
      try {
        const response = await mainAxios.patch(`/admin/blogs/${id}`, { status: 'draft' });
        return response.data;
      } catch {
        const response = await mainAxios.post(`/admin/blogs/${id}`, { status: 'draft' });
        return response.data;
      }
    }
    throw err;
  }
};

// 7. POST/PATCH /admin/blogs/:id/publish - Publish blog
export const publishBlog = async (id, payload = {}) => {
  return updateBlogStatus(id, 'published');
};

// 8. POST/PATCH /admin/blogs/:id/publish - Unpublish blog
export const unpublishBlog = async (id, payload = {}) => {
  return updateBlogStatus(id, 'unpublished');
};

// 9. POST/PATCH /admin/blogs/:id/publish - Set draft status
export const setBlogDraft = async (id, payload = {}) => {
  return updateBlogStatus(id, 'draft');
};

// 10. Toggle publish status for a blog
export const toggleBlogPublish = async (id, currentStatus) => {
  const isCurrentlyPublished = String(currentStatus || '').toLowerCase() === 'published';
  if (isCurrentlyPublished) {
    return unpublishBlog(id);
  } else {
    return publishBlog(id);
  }
};

// -----------------------------------------------------------------------------
// BLOG CATEGORIES API ENDPOINTS
// -----------------------------------------------------------------------------

// 1. GET /admin/blog-categories - List all blog categories
export const getBlogCategories = async (params = {}) => {
  const response = await mainAxios.get('/admin/blog-categories', { params });
  return response.data;
};

// 2. GET /admin/blog-categories/:id - Get single blog category
export const getBlogCategory = async (id) => {
  const response = await mainAxios.get(`/admin/blog-categories/${id}`);
  return response.data;
};

// 3. POST /admin/blog-categories - Create a new blog category
export const createBlogCategory = async (categoryData) => {
  const payload = {
    name: String(categoryData?.name || '').trim(),
    description: String(categoryData?.description || '').trim(),
    status: String(categoryData?.status || 'active').toLowerCase(),
    ...(categoryData?.slug ? { slug: String(categoryData.slug).trim() } : {}),
  };
  const response = await mainAxios.post('/admin/blog-categories', payload);
  return response.data;
};

// 4. PUT /admin/blog-categories/:id - Update blog category
export const updateBlogCategory = async (id, categoryData) => {
  const payload = {
    name: String(categoryData?.name || '').trim(),
    description: String(categoryData?.description || '').trim(),
    status: String(categoryData?.status || 'active').toLowerCase(),
    ...(categoryData?.slug ? { slug: String(categoryData.slug).trim() } : {}),
  };
  try {
    const response = await mainAxios.put(`/admin/blog-categories/${id}`, payload);
    return response.data;
  } catch (err) {
    if (err?.response?.status === 405) {
      const response = await mainAxios.post(`/admin/blog-categories/${id}`, payload);
      return response.data;
    }
    throw err;
  }
};

// 5. PATCH /admin/blog-categories/:id/deactivate - Activate / Deactivate status
export const deactivateBlogCategory = async (id, targetStatus) => {
  const body = targetStatus ? { status: targetStatus, action: targetStatus } : {};
  try {
    const response = await mainAxios.patch(`/admin/blog-categories/${id}/deactivate`, body);
    return response.data;
  } catch (err) {
    if (err?.response?.status === 405) {
      const response = await mainAxios.post(`/admin/blog-categories/${id}/deactivate`, body);
      return response.data;
    }
    throw err;
  }
};

// 6. DELETE /admin/blog-categories/:id - Delete blog category
export const deleteBlogCategory = async (id) => {
  const response = await mainAxios.delete(`/admin/blog-categories/${id}`);
  return response.data;
};

