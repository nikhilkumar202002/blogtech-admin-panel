import { useState } from 'react';
import {
  Plus,
  MoreVertical,
  Eye,
  Edit2,
  Trash2,
  Send,
  EyeOff,
  ArrowLeft,
  RefreshCw,
  Globe,
  ChevronDown,
} from 'lucide-react';
import { Button } from '../../ui/Button';
import { Badge } from '../../ui/Badge';
import { SearchInput } from '../../ui/SearchInput';
import { Select } from '../../ui/Select';
import { DataTable } from '../../ui/DataTable';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Avatar } from '../../ui/Avatar';
import { useToast } from '../../ui/ToastContext';
import { Breadcrumb } from '../../ui/Breadcrumb';
import { DropdownMenu } from '../../ui/DropdownMenu';
import { CreateBlog } from './CreateBlog';
import { BlogSingle } from './BlogSingle';
import { getStoredUser } from '../../../utils/auth.service';
import { sanitizeHtml } from '../../../utils/sanitize.helper';
import { formatImageUrl, handleImageError } from '../../../utils/image.helper';
import { publishBlog, unpublishBlog, updateBlogStatus } from '../../../utils/blog.service';

// Safe helper to extract category name whether string or object { id, name, slug }
const getCategoryName = (category) => {
  if (!category) return 'General';
  if (typeof category === 'object') return category.name || category.title || 'General';
  return String(category);
};

// Safe helper to extract author name whether string or object { id, name, email }
const getAuthorName = (author, fallback = 'Administrator') => {
  if (!author) return fallback;
  if (typeof author === 'object') return author.name || fallback;
  return String(author);
};

// Safe helper to normalize status into one of: 'draft' | 'unpublished' | 'published'
const normalizeStatusValue = (val) => {
  const s = String(val || '').toLowerCase();
  if (s === 'publish' || s === 'published') return 'published';
  if (s === 'unpublish' || s === 'unpublished') return 'unpublished';
  if (s === 'draft') return 'draft';
  return 'draft';
};

export const BlogsView = ({
  blogs = [],
  currentUser = null,
  onAddBlog,
  onUpdateBlog,
  onDeleteBlog,
  isCreateOpen = false,
  onCloseCreateOpen,
  isLoading = false,
  onRefresh,
}) => {
  const { addToast } = useToast();

  const currentUserName =
    currentUser?.name ||
    getStoredUser()?.name ||
    'Administrator';

  // View Mode: 'list' (Table view) | 'form' (Create / Edit Article) | 'preview' (Blog Article Preview Page)
  const [viewMode, setViewMode] = useState('list');

  // Filter Bar State
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  // Table Selection & Pagination State
  const [selectedRows, setSelectedRows] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Active Article & Dialogs
  const [editingBlog, setEditingBlog] = useState(null);
  const [previewBlog, setPreviewBlog] = useState(null);
  const [deleteBlogId, setDeleteBlogId] = useState(null);

  // Status Action Loading Map for 1-Click Toggle Switches
  const [statusActionLoading, setStatusActionLoading] = useState({});

  // Open Create Form View
  const handleOpenCreate = () => {
    setEditingBlog(null);
    setViewMode('form');
  };

  // Open Edit Form View
  const handleOpenEdit = (blog) => {
    setEditingBlog(blog);
    setViewMode('form');
  };

  // Adjust state during render when isCreateOpen changes (React recommended pattern)
  const [prevIsCreateOpen, setPrevIsCreateOpen] = useState(isCreateOpen);
  if (isCreateOpen !== prevIsCreateOpen) {
    setPrevIsCreateOpen(isCreateOpen);
    if (isCreateOpen) {
      setEditingBlog(null);
      setViewMode('form');
    }
  }

  // Open Preview Page View
  const handleOpenPreview = (blog) => {
    setPreviewBlog(blog);
    setViewMode('preview');
  };

  // Helper to normalize status values to: 'published' | 'unpublished' | 'draft'
  const normalizeStatusValue = (val) => {
    const s = String(val || '').toLowerCase();
    if (s === 'publish' || s === 'published') return 'published';
    if (s === 'unpublish' || s === 'unpublished') return 'unpublished';
    if (s === 'draft') return 'draft';
    return 'draft';
  };

  // Status Dropdown Select Handler (Draft | Unpublish | Publish)
  const handleStatusChange = async (blog, newStatus) => {
    const normNext = normalizeStatusValue(newStatus);
    const prevStatus = normalizeStatusValue(blog.status);
    if (normNext === prevStatus) return;

    const displayLabels = {
      draft: 'Draft',
      unpublished: 'Unpublish',
      published: 'Publish',
    };
    const targetLabel = displayLabels[normNext] || normNext;

    // 1. Instant Optimistic Update (0ms delay)
    const updated = { ...blog, status: normNext };
    onUpdateBlog && onUpdateBlog(updated, true);
    if (previewBlog && previewBlog.id === blog.id) {
      setPreviewBlog(updated);
    }

    setStatusActionLoading((prev) => ({ ...prev, [blog.id]: true }));

    try {
      if (blog.id && !String(blog.id).startsWith('BLOG-')) {
        await updateBlogStatus(blog.id, normNext);
      }
      addToast({
        title: 'Status Updated',
        message: `Article "${blog.title}" is now set to ${targetLabel}.`,
        type: normNext === 'published' ? 'success' : 'info',
      });
    } catch (err) {
      console.warn('Could not update status via status endpoint, rolling back:', err);
      // Revert on error
      const reverted = { ...blog, status: prevStatus };
      onUpdateBlog && onUpdateBlog(reverted, true);
      if (previewBlog && previewBlog.id === blog.id) {
        setPreviewBlog(reverted);
      }
      addToast({
        title: 'Status Update Failed',
        message: err?.response?.data?.message || 'Could not update publication status.',
        type: 'error',
      });
    } finally {
      setStatusActionLoading((prev) => ({ ...prev, [blog.id]: false }));
    }
  };

  // Contextual Status Toggle (Publish / Unpublish) via Native Backend Endpoint: /admin/blogs/:id/publish
  const handleToggleArticleStatus = async (blog) => {
    const isCurrentlyPublished = String(blog.status).toLowerCase() === 'published';
    const nextStatus = isCurrentlyPublished ? 'unpublished' : 'published';
    return handleStatusChange(blog, nextStatus);
  };

  // Confirm Delete Handler
  const handleConfirmDelete = () => {
    if (deleteBlogId) {
      onDeleteBlog(deleteBlogId);
      addToast({ title: 'Article Deleted', message: 'Blog article was permanently removed.', type: 'info' });
      setDeleteBlogId(null);
      if (previewBlog && previewBlog.id === deleteBlogId) {
        setPreviewBlog(null);
        setViewMode('list');
      }
      onRefresh && onRefresh();
    }
  };

  // Filtered & Sorted Blogs
  const filteredBlogs = blogs.filter((blog) => {
    const categoryName = getCategoryName(blog.category);
    const authorName = getAuthorName(blog.author, currentUserName);
    const title = blog.title || '';
    const slug = blog.slug || '';
    const q = (search || '').toLowerCase();

    const matchesSearch =
      !search ||
      title.toLowerCase().includes(q) ||
      slug.toLowerCase().includes(q) ||
      authorName.toLowerCase().includes(q) ||
      categoryName.toLowerCase().includes(q);

    const blogStatus = normalizeStatusValue(blog.status);
    const filterNorm = statusFilter ? normalizeStatusValue(statusFilter) : '';
    const matchesStatus = !filterNorm || blogStatus === filterNorm;
    return matchesSearch && matchesStatus;
  });

  const sortedBlogs = [...filteredBlogs].sort((a, b) => {
    const dateA = a.publishedAt || a.published_at || a.created_at || '';
    const dateB = b.publishedAt || b.published_at || b.created_at || '';
    if (sortBy === 'newest') return String(dateB).localeCompare(String(dateA));
    if (sortBy === 'oldest') return String(dateA).localeCompare(String(dateB));
    if (sortBy === 'updated') return String(dateB).localeCompare(String(dateA));
    return 0;
  });

  // Table Columns Setup
  const columns = [
    {
      header: 'Featured Image',
      key: 'coverImage',
      render: (row) => {
        const rawUrl = row.coverImage || row.featured_image_url || row.featured_image || row.featured_image_path;
        const imgUrl = formatImageUrl(rawUrl);
        return (
          <img
            src={imgUrl || ''}
            alt={row.title || 'Blog cover'}
            onError={(e) => handleImageError(e, row.title || 'Blog', true)}
            style={{
              width: '56px',
              height: '38px',
              borderRadius: '6px',
              objectFit: 'cover',
              border: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
            }}
          />
        );
      },
    },
    {
      header: 'Article Title',
      key: 'title',
      sortable: true,
      render: (row) => (
        <div style={{ maxWidth: '320px', cursor: 'pointer' }} onClick={() => handleOpenPreview(row)}>
          <div
            style={{
              fontSize: '13.5px',
              fontWeight: 600,
              color: '#0f172a',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
            title={typeof row.title === 'object' ? (row.title?.rendered || row.title?.name || '') : String(row.title || '')}
          >
            {typeof row.title === 'object' ? (row.title?.rendered || row.title?.name || '') : String(row.title || '')}
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '1px' }}>
            Category: {getCategoryName(row.category)} • /{typeof row.slug === 'object' ? (row.slug?.slug || row.slug?.name || '') : String(row.slug || '')}
          </div>
        </div>
      ),
    },
    {
      header: 'Publication Date',
      key: 'publishedAt',
      sortable: true,
      render: (row) => {
        const rawDate = row.publishedAt || row.published_at || row.created_at || '';
        const displayDate = rawDate ? String(rawDate).split('T')[0] : '—';
        return <span style={{ fontSize: '13px', color: '#334155', whiteSpace: 'nowrap' }}>{displayDate}</span>;
      },
    },
    {
      header: 'Status',
      key: 'status',
      sortable: true,
      render: (row) => {
        const currentStatus = normalizeStatusValue(row.status);
        const isBusy = Boolean(statusActionLoading[row.id]);

        // Status-based dynamic color badge styling
        const statusColors = {
          published: {
            bg: 'bg-emerald-50 hover:bg-emerald-100/80',
            border: 'border-emerald-300 focus:border-emerald-500',
            text: 'text-emerald-800',
            dot: 'bg-emerald-500',
          },
          unpublished: {
            bg: 'bg-slate-100 hover:bg-slate-200/80',
            border: 'border-slate-300 focus:border-slate-500',
            text: 'text-slate-800',
            dot: 'bg-slate-400',
          },
          draft: {
            bg: 'bg-amber-50 hover:bg-amber-100/80',
            border: 'border-amber-300 focus:border-amber-500',
            text: 'text-amber-800',
            dot: 'bg-amber-500',
          },
        };

        const activeColor = statusColors[currentStatus] || statusColors.draft;

        return (
          <div
            className="inline-flex items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative inline-flex items-center">
              {/* Status color indicator dot */}
              <span
                className={`absolute left-2.5 w-2 h-2 rounded-full pointer-events-none transition-colors ${
                  isBusy ? 'hidden' : activeColor.dot
                }`}
              />

              {/* Spinner when updating */}
              {isBusy && (
                <span className="absolute left-2 pointer-events-none">
                  <RefreshCw size={11} className="animate-spin text-slate-500" />
                </span>
              )}

              {/* Status Dropdown Select with 3 statuses: Draft, Unpublish, Publish */}
              <select
                value={currentStatus}
                disabled={isBusy}
                onChange={(e) => handleStatusChange(row, e.target.value)}
                className={`appearance-none text-xs font-semibold pl-6 pr-7 py-1 rounded-lg border shadow-2xs outline-none cursor-pointer transition-all focus:ring-2 focus:ring-[#a34b03]/20 ${
                  activeColor.bg
                } ${activeColor.border} ${activeColor.text} ${
                  isBusy ? 'opacity-60 cursor-not-allowed' : ''
                }`}
                title="Select article publication status"
              >
                <option value="draft" className="bg-white text-slate-900 font-medium">
                  Draft
                </option>
                <option value="unpublished" className="bg-white text-slate-900 font-medium">
                  Unpublish
                </option>
                <option value="published" className="bg-white text-slate-900 font-medium">
                  Publish
                </option>
              </select>

              {/* Custom Chevron Down Indicator */}
              <ChevronDown
                size={13}
                className={`absolute right-2 pointer-events-none opacity-60 ${activeColor.text}`}
              />
            </div>
          </div>
        );
      },
    },
    {
      header: 'Last Updated',
      key: 'updated',
      sortable: true,
      render: () => <span style={{ fontSize: '12px', color: '#64748b', whiteSpace: 'nowrap' }}>Recently</span>,
    },
    {
      header: 'Actions',
      key: 'actions',
      align: 'right',
      render: (row) => {
        const isPublished = String(row.status || '').toLowerCase() === 'published';
        const contextualLabel = isPublished ? 'Unpublish' : 'Publish';
        const contextualIcon = isPublished ? EyeOff : Globe;

        return (
          <DropdownMenu
            trigger={
              <button
                type="button"
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  cursor: 'pointer',
                  padding: '4px',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="Actions Menu"
              >
                <MoreVertical size={16} />
              </button>
            }
            items={[
              { label: 'View Details', icon: Eye, onClick: () => handleOpenPreview(row) },
              { label: 'Edit Article', icon: Edit2, onClick: () => handleOpenEdit(row) },
              {
                label: contextualLabel,
                icon: contextualIcon,
                onClick: () => handleToggleArticleStatus(row),
              },
              { divider: true },
              { label: 'Delete', icon: Trash2, danger: true, onClick: () => setDeleteBlogId(row.id) },
            ]}
          />
        );
      },
    },
  ];

  /* -------------------------------------------------------------------------- */
  /* SINGLE VIEW: DEDICATED ARTICLE DETAILS & METADATA PAGE                     */
  /* -------------------------------------------------------------------------- */
  if ((viewMode === 'preview' || viewMode === 'single') && previewBlog) {
    return (
      <BlogSingle
        blog={previewBlog}
        currentUser={currentUser}
        onBack={() => {
          setViewMode('list');
          setPreviewBlog(null);
        }}
        onEdit={(blogToEdit) => {
          handleOpenEdit(blogToEdit);
        }}
        onRefresh={() => {
          onRefresh && onRefresh();
        }}
      />
    );
  }

  /* -------------------------------------------------------------------------- */
  /* FORM VIEW: CREATE / EDIT BLOG ARTICLE CMS PAGE                             */
  /* -------------------------------------------------------------------------- */
  if (viewMode === 'form') {
    return (
      <CreateBlog
        key={editingBlog?.id || 'new-blog'}
        initialBlog={editingBlog}
        currentUser={currentUser}
        onBack={() => {
          setViewMode('list');
          setEditingBlog(null);
          onCloseCreateOpen && onCloseCreateOpen();
        }}
        onSuccess={(savedBlog) => {
          if (editingBlog) {
            onUpdateBlog && onUpdateBlog(savedBlog);
          } else {
            onAddBlog && onAddBlog(savedBlog);
          }
          setViewMode('list');
          setEditingBlog(null);
          onCloseCreateOpen && onCloseCreateOpen();
          onRefresh && onRefresh();
        }}
        onSave={(savedBlog) => {
          if (editingBlog) {
            onUpdateBlog && onUpdateBlog(savedBlog);
          } else {
            onAddBlog && onAddBlog(savedBlog);
          }
          setViewMode('list');
          setEditingBlog(null);
          onCloseCreateOpen && onCloseCreateOpen();
          onRefresh && onRefresh();
        }}
        onPreview={(blogData) => {
          setEditingBlog(blogData);
          setPreviewBlog(blogData);
          setViewMode('preview');
        }}
      />
    );
  }

  /* -------------------------------------------------------------------------- */
  /* LIST VIEW: BLOG MANAGEMENT TABLE & FILTER BAR                              */
  /* -------------------------------------------------------------------------- */
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* HEADER */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <Breadcrumb
            items={[
              { label: 'Dashboard', onClick: () => setViewMode('list') },
              { label: 'Blogs' },
            ]}
          />
          <h1 style={{ fontSize: '28px', fontWeight: 700, color: '#0f172a', margin: '8px 0 0 0', letterSpacing: '-0.02em' }}>
            Blogs
          </h1>
          <p style={{ fontSize: '13.5px', color: '#64748b', margin: '4px 0 0 0' }}>
            Create, manage and publish company articles.
          </p>
        </div>

        <Button variant="primary" icon={Plus} onClick={handleOpenCreate}>
          Create Article
        </Button>
      </div>

      {/* FILTER BAR */}
      <div
        className="mobile-stack"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          width: '100%',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0, flexWrap: 'nowrap' }}>
          <div style={{ width: '240px', flexShrink: 0 }}>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search articles..."
            />
          </div>

          <div style={{ width: '140px', flexShrink: 0 }}>
            <Select
              fullWidth
              value={statusFilter}
              onChange={setStatusFilter}
              placeholder="All Statuses"
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'Published', label: 'Published' },
                { value: 'Draft', label: 'Draft' },
                { value: 'Unpublished', label: 'Unpublished' },
              ]}
            />
          </div>
        </div>

        <div style={{ width: '165px', flexShrink: 0 }}>
          <Select
            fullWidth
            value={sortBy}
            onChange={setSortBy}
            options={[
              { value: 'newest', label: 'Sort: Newest' },
              { value: 'oldest', label: 'Sort: Oldest' },
              { value: 'updated', label: 'Sort: Recently Updated' },
            ]}
          />
        </div>
      </div>

      {/* BLOG TABLE */}
      <DataTable
        columns={columns}
        data={sortedBlogs}
        selectedRows={selectedRows}
        onSelectRow={setSelectedRows}
        onSelectAll={setSelectedRows}
        currentPage={currentPage}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={setPageSize}
        isLoading={isLoading}
        emptyTitle="No articles yet"
        emptyDescription="Create your first article to publish content on your website."
        onEmptyAction={handleOpenCreate}
        emptyActionLabel="Create your first article"
      />

      {/* DELETE CONFIRMATION MODAL */}
      <ConfirmDialog
        isOpen={!!deleteBlogId}
        onClose={() => setDeleteBlogId(null)}
        onConfirm={handleConfirmDelete}
        title="Delete this article?"
        message="Deleting this article will permanently remove it."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        type="danger"
      />
    </div>
  );
};

export default BlogsView;
