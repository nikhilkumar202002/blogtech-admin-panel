import { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit2, Plus, RefreshCw, Search, Tag, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { DataTable } from '../../ui/DataTable';
import { FormField } from '../../ui/FormField';
import { Modal } from '../../ui/Modal';
import { useToast } from '../../ui/ToastContext';
import {
  createBlogCategory,
  deactivateBlogCategory,
  deleteBlogCategory,
  getBlogCategories,
  updateBlogCategory,
} from '../../../utils/blog.service';

const getCategoryList = (response) => {
  if (Array.isArray(response?.data?.data)) return response.data.data;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response)) return response;
  return [];
};

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message ||
  Object.values(error?.response?.data?.errors || {}).flat()[0] ||
  fallback;

const getFieldErrors = (error) => {
  const serverErrors = error?.response?.data?.errors || {};
  return ['name', 'description', 'status'].reduce((fieldErrors, field) => {
    const message = Array.isArray(serverErrors[field]) ? serverErrors[field][0] : serverErrors[field];
    if (typeof message === 'string' && message.trim()) fieldErrors[field] = message;
    return fieldErrors;
  }, {});
};

const emptyForm = { name: '', description: '', status: 'active' };

export const BlogCategoriesView = () => {
  const { addToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formData, setFormData] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState({});
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [statusLoadingId, setStatusLoadingId] = useState(null);

  const loadCategories = useCallback(async () => {
    try {
      const response = await getBlogCategories();
      setCategories(getCategoryList(response));
    } catch (error) {
      addToast({
        title: 'Could Not Load Categories',
        message: getErrorMessage(error, 'Blog categories could not be loaded. Please try again.'),
        type: 'error',
      });
    }
  }, [addToast]);

  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      await loadCategories();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    getBlogCategories()
      .then((response) => {
        if (isMounted) setCategories(getCategoryList(response));
      })
      .catch((error) => {
        if (!isMounted) return;
        addToast({
          title: 'Could Not Load Categories',
          message: getErrorMessage(error, 'Blog categories could not be loaded. Please try again.'),
          type: 'error',
        });
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [addToast]);

  const filteredCategories = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return categories;
    return categories.filter((category) =>
      [category.name, category.description, category.slug]
        .some((value) => String(value || '').toLowerCase().includes(term))
    );
  }, [categories, search]);

  const openCreateForm = () => {
    setEditingCategory(null);
    setFormData(emptyForm);
    setFormErrors({});
    setIsFormOpen(true);
  };

  const openEditForm = (category) => {
    setEditingCategory(category);
    setFormErrors({});
    setFormData({
      name: category.name || '',
      description: category.description || '',
      status: String(category.status || 'active').toLowerCase(),
    });
    setIsFormOpen(true);
  };

  const handleSave = async (event) => {
    event?.preventDefault();
    const payload = {
      ...formData,
      name: formData.name.trim(),
      description: formData.description.trim(),
    };
    const validationErrors = {};
    if (!payload.name) {
      validationErrors.name = 'Category name is required.';
    } else if (payload.name.length > 120) {
      validationErrors.name = 'Category name must be 120 characters or fewer.';
    }
    if (payload.description.length > 1000) {
      validationErrors.description = 'Description must be 1,000 characters or fewer.';
    }
    if (!['active', 'inactive'].includes(payload.status)) {
      validationErrors.status = 'Choose either Active or Inactive.';
    }

    setFormErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSaving(true);
    try {
      if (editingCategory?.id) {
        await updateBlogCategory(editingCategory.id, payload);
        addToast({ title: 'Category Updated', message: `"${payload.name}" was updated.`, type: 'success' });
      } else {
        await createBlogCategory(payload);
        addToast({ title: 'Category Created', message: `"${payload.name}" was created.`, type: 'success' });
      }
      setIsFormOpen(false);
      await loadCategories();
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      setFormErrors(fieldErrors);
      addToast({
        title: 'Could Not Save Category',
        message:
          error?.response?.data?.message ||
          (Object.keys(fieldErrors).length === 0
            ? getErrorMessage(error, 'The category could not be saved. Please try again.')
            : 'Review the highlighted fields and correct the errors.'),
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (category) => {
    const currentStatus = String(category.status || 'active').toLowerCase();
    const nextStatus = currentStatus === 'active' ? 'inactive' : 'active';
    setStatusLoadingId(category.id);
    try {
      const response = await deactivateBlogCategory(category.id, nextStatus);
      const updated = response?.data?.data || response?.data;
      setCategories((prev) =>
        prev.map((item) =>
          item.id === category.id
            ? { ...item, ...(updated && typeof updated === 'object' ? updated : {}), status: nextStatus }
            : item
        )
      );
      addToast({
        title: `Category ${nextStatus === 'active' ? 'Activated' : 'Deactivated'}`,
        message: `"${category.name}" is now ${nextStatus}.`,
        type: 'success',
      });
    } catch (error) {
      addToast({
        title: 'Could Not Update Status',
        message: getErrorMessage(error, 'The category status could not be changed. Please try again.'),
        type: 'error',
      });
    } finally {
      setStatusLoadingId(null);
    }
  };

  const handleDelete = async () => {
    if (!categoryToDelete?.id) return;
    setIsDeleting(true);
    try {
      await deleteBlogCategory(categoryToDelete.id);
      setCategories((prev) => prev.filter((category) => category.id !== categoryToDelete.id));
      addToast({
        title: 'Category Deleted',
        message: `"${categoryToDelete.name}" was permanently deleted.`,
        type: 'success',
      });
      setCategoryToDelete(null);
    } catch (error) {
      addToast({
        title: 'Could Not Delete Category',
        message: getErrorMessage(error, 'The category could not be deleted. Please try again.'),
        type: 'error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'CATEGORY',
      sortable: true,
      render: (category) => (
        <div className="min-w-[180px]">
          <div className="font-semibold text-slate-900">{category.name || 'Unnamed category'}</div>
          {category.slug && <div className="text-xs text-slate-400 mt-0.5">{category.slug}</div>}
        </div>
      ),
    },
    {
      key: 'description',
      header: 'DESCRIPTION',
      render: (category) => (
        <span className="block max-w-lg text-slate-500 line-clamp-2">
          {category.description || 'No description'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'STATUS',
      sortable: true,
      render: (category) => {
        const status = String(category.status || 'active').toLowerCase();
        const isActive = status === 'active';
        const isUpdating = statusLoadingId === category.id;
        return (
          <div className="flex items-center">
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              aria-label={`${isActive ? 'Deactivate' : 'Activate'} ${category.name}`}
              disabled={isUpdating}
              onClick={() => handleToggleStatus(category)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-0 transition-colors focus:outline-none focus:ring-2 focus:ring-[#a34b03]/40 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60 ${
                isActive ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  isActive ? 'translate-x-[22px]' : 'translate-x-0.5'
                }`}
              />
              {isUpdating && (
                <span className="sr-only">Updating category status</span>
              )}
            </button>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'ACTIONS',
      align: 'right',
      render: (category) => {
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="sm"
              icon={Edit2}
              onClick={() => openEditForm(category)}
              aria-label={`Edit ${category.name}`}
            >
              Edit
            </Button>
            <Button
              variant="ghost"
              size="icon"
              icon={Trash2}
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              onClick={() => setCategoryToDelete(category)}
              aria-label={`Delete ${category.name}`}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
            <Tag size={15} />
            <span>Blog Management</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Blog Categories</h1>
          <p className="text-sm text-slate-500 mt-1">Organize blog articles into manageable categories.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            icon={RefreshCw}
            onClick={handleRefresh}
            isLoading={isLoading}
          >
            Refresh
          </Button>
          <Button variant="primary" icon={Plus} onClick={openCreateForm}>
            Add Category
          </Button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-sm">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search categories..."
              aria-label="Search categories"
              className="w-full h-9 pl-9 pr-3 text-sm border border-slate-200 rounded-lg outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>
          <span className="text-xs text-slate-500">
            {categories.length} {categories.length === 1 ? 'category' : 'categories'}
          </span>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredCategories}
        isLoading={isLoading}
        selectable={false}
        emptyTitle={search ? 'No matching categories' : 'No blog categories yet'}
        emptyDescription={search ? 'Try another search term.' : 'Create a category to organize your blog articles.'}
        emptyIcon={Tag}
        onEmptyAction={search ? undefined : openCreateForm}
        emptyActionLabel={search ? undefined : 'Add Category'}
      />

      <Modal
        isOpen={isFormOpen}
        onClose={() => !isSaving && setIsFormOpen(false)}
        title={editingCategory ? 'Edit Blog Category' : 'Create Blog Category'}
        subtitle="Category details are used to organize blog articles."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsFormOpen(false)} isDisabled={isSaving}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave} isLoading={isSaving}>
              {editingCategory ? 'Save Changes' : 'Create Category'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave}>
          <FormField
            label="Name"
            required
            error={formErrors.name}
            errorId="blog-category-name-error"
            id="blog-category-name"
          >
            <input
              autoFocus
              id="blog-category-name"
              aria-required="true"
              aria-invalid={Boolean(formErrors.name)}
              aria-describedby={formErrors.name ? 'blog-category-name-error' : undefined}
              maxLength={120}
              value={formData.name}
              onChange={(event) => {
                setFormData((prev) => ({ ...prev, name: event.target.value }));
                setFormErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="e.g. Artificial Intelligence"
              className={`w-full h-10 px-3 text-sm border rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/15 ${
                formErrors.name
                  ? 'border-rose-400 focus:border-rose-500'
                  : 'border-slate-200 focus:border-indigo-500'
              }`}
            />
          </FormField>
          <FormField
            label="Description"
            error={formErrors.description}
            errorId="blog-category-description-error"
            id="blog-category-description"
          >
            <textarea
              id="blog-category-description"
              rows={4}
              maxLength={1000}
              aria-invalid={Boolean(formErrors.description)}
              aria-describedby={formErrors.description ? 'blog-category-description-error' : undefined}
              value={formData.description}
              onChange={(event) => {
                setFormData((prev) => ({ ...prev, description: event.target.value }));
                setFormErrors((prev) => ({ ...prev, description: undefined }));
              }}
              placeholder="Briefly describe this category"
              className={`w-full p-3 text-sm border rounded-lg outline-none resize-y focus:ring-2 focus:ring-indigo-500/15 ${
                formErrors.description
                  ? 'border-rose-400 focus:border-rose-500'
                  : 'border-slate-200 focus:border-indigo-500'
              }`}
            />
          </FormField>
          <FormField
            label="Status"
            error={formErrors.status}
            errorId="blog-category-status-error"
            id="blog-category-status"
          >
            <select
              id="blog-category-status"
              aria-invalid={Boolean(formErrors.status)}
              aria-describedby={formErrors.status ? 'blog-category-status-error' : undefined}
              value={formData.status}
              onChange={(event) => {
                setFormData((prev) => ({ ...prev, status: event.target.value }));
                setFormErrors((prev) => ({ ...prev, status: undefined }));
              }}
              className={`w-full h-10 px-3 text-sm border rounded-lg bg-white outline-none focus:ring-2 focus:ring-indigo-500/15 ${
                formErrors.status
                  ? 'border-rose-400 focus:border-rose-500'
                  : 'border-slate-200 focus:border-indigo-500'
              }`}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(categoryToDelete)}
        onClose={() => !isDeleting && setCategoryToDelete(null)}
        onConfirm={handleDelete}
        title="Delete Blog Category?"
        message={`Are you sure you want to permanently delete "${categoryToDelete?.name || 'this category'}"? This action cannot be undone.`}
        confirmLabel="Delete Category"
        type="delete"
        isLoading={isDeleting}
      />
    </div>
  );
};

export default BlogCategoriesView;
