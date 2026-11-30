import React, { useState } from 'react';
import {
  LayoutDashboard,
  Package,
  Wrench,
  Briefcase,
  FileText,
  Tag,
  Settings,
  LogOut,
  X,
  ChevronDown,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { canAccessTab, formatRoleLabel } from '../../utils/rbac.helper';

export const Sidebar = ({
  activeTab = 'dashboard',
  onTabChange,
  isCollapsed = false,
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile,
  badgeCounts = {},
  user = null,
  onLogoutClick,
}) => {
  const navSections = [
    {
      title: 'MAIN',
      items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      title: 'MANAGEMENT',
      items: [
        { id: 'products', label: 'Products', icon: Package },
        { id: 'services', label: 'Services', icon: Wrench },
        { id: 'careers', label: 'Careers', icon: Briefcase },
        {
          id: 'blogs',
          label: 'Blogs',
          icon: FileText,
          subItems: [
            { id: 'blogs', label: 'Blogs', icon: FileText },
            { id: 'blog-categories', label: 'Blog Category', icon: Tag },
          ],
        },
      ],
    },
    {
      title: 'SYSTEM',
      items: [{ id: 'settings', label: 'Settings', icon: Settings }],
    },
  ];

  // RBAC Filter: Only include items allowed for current user's role (e.g. Editor only sees Careers, Blogs, Dashboard, Settings)
  const accessibleSections = navSections
    .map((section) => ({
      ...section,
      items: section.items
        .map((item) => {
          if (item.subItems) {
            const allowedSubs = item.subItems.filter((sub) => canAccessTab(user?.role, sub.id));
            if (allowedSubs.length === 0) return null;
            return { ...item, subItems: allowedSubs };
          }
          return canAccessTab(user?.role, item.id) ? item : null;
        })
        .filter(Boolean),
    }))
    .filter((section) => section.items.length > 0);

  // Submenu open/collapse state map
  const [openSubmenus, setOpenSubmenus] = useState({
    blogs: true,
  });

  const toggleSubmenu = (menuId) => {
    setOpenSubmenus((prev) => ({
      ...prev,
      [menuId]: !prev[menuId],
    }));
  };

  const handleNavClick = (id) => {
    onTabChange(id);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 md:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed top-0 left-0 h-screen bg-white border-r border-slate-200 flex flex-col z-50 transition-all duration-200 shadow-xl md:shadow-xs ${
          isCollapsed ? 'md:w-[72px]' : 'md:w-64'
        } ${
          isMobileOpen
            ? 'translate-x-0 w-72 max-w-[85vw]'
            : '-translate-x-full md:translate-x-0 w-72 md:w-64'
        }`}
      >
        {/* BRAND HEADER */}
        <div
          className={`h-16 flex items-center border-b border-slate-100 shrink-0 px-4 justify-between`}
        >
          <div className="flex items-center gap-2.5">
            <img
              src={isCollapsed ? '/fav-icon.jpg' : '/MAIN-LOGO.png'}
              alt="BLOGTECH Logo"
              className={`transition-all duration-200 object-contain ${
                isCollapsed ? 'h-8 w-8 rounded-lg' : 'h-9 w-auto max-w-[140px]'
              }`}
            />
          </div>

          {/* Close button for mobile drawer */}
          <button
            type="button"
            onClick={onCloseMobile}
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title="Close Menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* NAVIGATION SECTIONS */}
        <div className="p-3 flex-1 overflow-y-auto flex flex-col gap-5">
          {accessibleSections.map((section, idx) => (
            <div key={idx} className="flex flex-col gap-1">
              {!isCollapsed ? (
                <div className="text-[10.5px] font-bold text-slate-400 tracking-wider px-2.5 pb-1.5 uppercase">
                  {section.title}
                </div>
              ) : (
                idx > 0 && <div className="h-px bg-slate-100 my-1 mx-2" />
              )}

              {section.items.map((item) => {
                const Icon = item.icon;
                const hasSubItems = Boolean(item.subItems?.length);
                const isActive =
                  activeTab === item.id || item.subItems?.some((sub) => activeTab === sub.id);

                return (
                  <div key={item.id}>
                    <div className="flex items-center">
                      <button
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        title={isCollapsed ? item.label : undefined}
                        className={`flex-1 flex items-center rounded-lg border-0 text-[13.5px] cursor-pointer transition-colors relative ${
                          isCollapsed ? 'justify-center py-2.5 px-0' : 'justify-start py-2.5 px-3'
                        } ${
                          isActive
                            ? 'bg-[#a34b03]/10 text-[#a34b03] font-semibold'
                            : 'bg-transparent text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        {isActive && (
                          <div className="absolute left-0 top-[18%] bottom-[18%] w-[3.5px] rounded-r bg-[#a34b03]" />
                        )}
                        <div className="flex items-center gap-2.5">
                          <Icon
                            size={18}
                            className={`shrink-0 ${isActive ? 'text-[#a34b03]' : 'text-slate-500'}`}
                          />
                          {!isCollapsed && <span>{item.label}</span>}
                        </div>
                      </button>
                      {hasSubItems && !isCollapsed && (
                        <button
                          type="button"
                          aria-label={`${openSubmenus[item.id] ? 'Collapse' : 'Expand'} ${item.label} submenu`}
                          aria-expanded={Boolean(openSubmenus[item.id])}
                          onClick={() => toggleSubmenu(item.id)}
                          className="h-9 w-8 shrink-0 border-0 bg-transparent text-slate-400 hover:text-slate-700 cursor-pointer flex items-center justify-center"
                        >
                          <ChevronDown
                            size={15}
                            className={`transition-transform ${openSubmenus[item.id] ? 'rotate-180' : ''}`}
                          />
                        </button>
                      )}
                    </div>
                    {hasSubItems && !isCollapsed && openSubmenus[item.id] && (
                      <div className="ml-5 mt-1 border-l border-slate-200 pl-2 flex flex-col gap-0.5">
                        {item.subItems.map((sub) => {
                          const SubIcon = sub.icon;
                          const isSubActive = activeTab === sub.id;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => handleNavClick(sub.id)}
                              className={`w-full flex items-center gap-2 rounded-md px-2.5 py-2 border-0 text-left text-[12.5px] cursor-pointer transition-colors ${
                                isSubActive
                                  ? 'bg-[#a34b03]/10 text-[#a34b03] font-semibold'
                                  : 'bg-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                              }`}
                            >
                              <SubIcon size={15} className="shrink-0" />
                              <span>{sub.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* USER PROFILE & LOGOUT FOOTER */}
        <div
          className={`border-t border-slate-100 bg-white flex items-center shrink-0 gap-2.5 ${
            isCollapsed ? 'p-2.5 px-2 justify-center' : 'p-3.5 px-4 justify-between'
          }`}
        >
          <div
            className="flex items-center gap-2.5 overflow-hidden cursor-pointer flex-1"
            onClick={() => {
              onTabChange && onTabChange('settings');
              if (onCloseMobile) onCloseMobile();
            }}
            title="View Account Settings"
          >
            <Avatar
              name={user?.name || 'Admin'}
              size="md"
              status={user?.status || 'active'}
              showStatus={true}
            />
            {!isCollapsed && (
              <div className="overflow-hidden text-left leading-tight min-w-0">
                <div className="text-[13px] font-semibold text-slate-900 truncate">
                  {user?.name || 'Admin'}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[10px] font-medium text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-1.5 py-0.5 rounded leading-none">
                    {formatRoleLabel(user?.role)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {!isCollapsed && (
            <button
              type="button"
              onClick={onLogoutClick}
              title="Sign Out of BLOGTECH"
              className="w-8 h-8 rounded-md border-0 bg-transparent text-slate-500 cursor-pointer flex items-center justify-center shrink-0 transition-colors hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
