import React from 'react';
import { ChevronRight, Home, MoreHorizontal } from 'lucide-react';

const Breadcrumbs = ({ items = [], onNavigate }) => {
  // Logic to handle extremely deep nesting (UX Polish)
  const MAX_VISIBLE = 4;
  const shouldCollapse = items.length > MAX_VISIBLE;
  
  const displayItems = shouldCollapse 
    ? [items[0], { id: 'ellipsis', name: '...' }, ...items.slice(-2)] 
    : items;

  return (
    <nav 
      aria-label="Breadcrumb"
      className="flex items-center space-x-1 md:space-x-2 text-sm text-gray-500 mb-6 px-4 py-2 bg-gray-50/50 rounded-lg border border-gray-100 w-fit"
    >
      {displayItems.map((item, index) => {
        const isLast = index === displayItems.length - 1;
        const isRoot = item.name === "My Drive";

        return (
          <React.Fragment key={item.id || `breadcrumb-${index}`}>
            <div className="flex items-center">
              <button
                onClick={() => item.id !== 'ellipsis' && onNavigate(item.id)}
                className={`
                  flex items-center px-2 py-1 rounded-md transition-all duration-200
                  ${isLast 
                    ? "font-bold text-gray-900 cursor-default" 
                    : "hover:bg-gray-200 hover:text-blue-700 cursor-pointer active:scale-95"}
                  ${item.id === 'ellipsis' ? "cursor-help" : ""}
                `}
                disabled={isLast || item.id === 'ellipsis'}
                title={item.name}
              >
                {isRoot && <Home size={16} className="mr-1.5 text-blue-600" />}
                
                <span className="max-w-[120px] truncate">
                  {item.name}
                </span>
              </button>

              {!isLast && (
                <ChevronRight size={14} className="ml-1 text-gray-400 flex-shrink-0" />
              )}
            </div>
          </React.Fragment>
        );
      })}
    </nav>
  );
};

export default Breadcrumbs;