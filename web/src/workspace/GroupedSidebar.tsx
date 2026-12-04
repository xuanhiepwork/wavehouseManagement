import { useId, useState, type ReactNode } from 'react';
import './GroupedSidebar.css';

/** UI-only: caller supplies only items already approved by the app's RBAC filter. */
export type GroupedSidebarItem = {
    id: string;
    label: string;
};

type SidebarGroup<T extends GroupedSidebarItem> = {
    id: string;
    title: string;
    symbol: string;
    items: T[];
};

/** IDs mirror WorkspaceApp.navigation; do not change routing or authorization. */
const GROUP_SPEC: ReadonlyArray<{
    id: string;
    title: string;
    symbol: string;
    ids: readonly string[];
}> = [
    {
        id: 'shift-sales', title: 'Ca làm & bán hàng', symbol: '▤',
        ids: ['scheduling', 'shift', 'receiving', 'sales', 'reconciliation'],
    },
    {
        id: 'inventory', title: 'Kho & nhập xuất', symbol: '▧',
        ids: ['kitchen', 'inventory', 'receipts', 'issues', 'transfers'],
    },
    {
        id: 'distribution', title: 'Giao nhận & điều phối', symbol: '⇄',
        ids: ['delivery', 'kitchen-planning', 'delivery-discrepancies',
            'delivery-reconciliation', 'stock-writeoffs', 'stock-audit', 'planning'],
    },
    {
        id: 'ai', title: 'AI & phân tích', symbol: '✦',
        ids: ['ai-forecast', 'ai-evidence'],
    },
    {
        id: 'organization', title: 'Danh mục & tổ chức', symbol: '▦',
        ids: ['catalog', 'areas', 'branches', 'users'],
    },
];

function groupNavigation<T extends GroupedSidebarItem>(visibleItems: readonly T[]): {
    overview: T | undefined;
    groups: SidebarGroup<T>[];
} {
    const byId = new Map(visibleItems.map(item => [item.id, item]));
    const overview = byId.get('overview');
    const used = new Set<string>(['overview', 'settings']);
    const groups: SidebarGroup<T>[] = [];

    for (const spec of GROUP_SPEC) {
        const items: T[] = [];
        for (const id of spec.ids) {
            const item = byId.get(id);
            if (item && !used.has(id)) {
                items.push(item);
                used.add(id);
            }
        }
        if (items.length > 0) groups.push({
            id: spec.id, title: spec.title, symbol: spec.symbol, items,
        });
    }

    // Future navigation links must not disappear if they are not yet grouped.
    const ungrouped = visibleItems.filter(item => !used.has(item.id));
    if (ungrouped.length > 0) groups.push({
        id: 'other', title: 'Khác', symbol: '⋯', items: ungrouped,
    });
    return { overview, groups };
}

export type GroupedSidebarProps<T extends GroupedSidebarItem> = {
    visibleItems: readonly T[];
    isActive: (item: T) => boolean;
    renderLink: (item: T, className: string, active: boolean) => ReactNode;
    catalogSection?: 'ingredients' | 'products' | 'recipes';
    onCatalogSection?: (section: 'ingredients' | 'products' | 'recipes') => void;
    navigationDisabled?: boolean;
};

/**
 * A single-open accordion. Expanding a folder never navigates.
 * An external page change automatically reveals its containing folder,
 * without an effect that changes state during rendering.
 */
export default function GroupedSidebar<T extends GroupedSidebarItem>({
    visibleItems, isActive, renderLink, catalogSection, onCatalogSection, navigationDisabled,
}: GroupedSidebarProps<T>) {
    const { overview, groups } = groupNavigation(visibleItems);
    const activeItem = visibleItems.find(isActive);
    const activeId = activeItem?.id ?? null;
    const autoOpen = groups.find(group => group.items.some(item => item.id === activeId))?.id ?? null;
    const [manual, setManual] = useState<{ activeId: string | null; groupId: string | null } | null>(null);
    const openGroup = manual?.activeId === activeId ? manual.groupId : autoOpen;
    const uid = useId().replace(/:/g, '');
    const [catalogOpen, setCatalogOpen] = useState<boolean | null>(null);
    const catalogExpanded = catalogOpen ?? activeId === 'catalog';
    const settings = visibleItems.find(item => item.id === 'settings');

    return (
        <nav aria-label="Điều hướng chính" className="wh-group-nav">
            {overview && <div className="wh-group-nav__quick">
                {renderLink(overview,
                    `wh-group-nav__link wh-group-nav__link--quick${isActive(overview) ? ' is-active' : ''}`,
                    isActive(overview))}
            </div>}
            {groups.map(group => {
                const expanded = openGroup === group.id;
                const hasActiveChild = group.items.some(item => item.id === activeId);
                const contentId = `${uid}-${group.id}`;
                return <div key={group.id} className="wh-group-nav__section">
                    <div className="wh-group-nav__heading">
                        <button type="button"
                            className={`wh-group-nav__toggle${hasActiveChild ? ' has-active-child' : ''}`}
                            aria-expanded={expanded}
                            aria-controls={contentId}
                            onClick={() => setManual({
                                activeId,
                                groupId: expanded ? null : group.id,
                            })}>
                            <span className="wh-group-nav__folder" aria-hidden="true">{group.symbol}</span>
                            <span className="wh-group-nav__title">{group.title}</span>
                            <span className="wh-group-nav__count">{group.items.length}</span>
                            <svg className={`wh-group-nav__chevron${expanded ? ' is-open' : ''}`}
                                width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                                <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor"
                                    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>
                    </div>
                    <div id={contentId} className="wh-group-nav__items" hidden={!expanded}>
                        {group.items.map(item => item.id === 'catalog' && onCatalogSection ? <div key={item.id} className="wh-catalog-nav">
                            <button type="button" className="wh-nav-item wh-group-nav__link" aria-expanded={catalogExpanded} aria-controls={`${uid}-catalog`} onClick={() => setCatalogOpen(!catalogExpanded)}>{item.label}<span aria-hidden="true">{catalogExpanded ? '▴' : '▾'}</span></button>
                            <div id={`${uid}-catalog`} hidden={!catalogExpanded}>
                                {(['ingredients', 'products', 'recipes'] as const).map((section, index) => <button type="button" key={section} disabled={navigationDisabled} className={`wh-nav-item wh-group-nav__link${activeId === 'catalog' && catalogSection === section ? ' is-active' : ''}`} aria-current={activeId === 'catalog' && catalogSection === section ? 'page' : undefined} onClick={() => onCatalogSection(section)}>{['Nguyên liệu', 'Sản phẩm', 'Công thức'][index]}</button>)}
                            </div>
                        </div> : renderLink(item, `wh-group-nav__link${isActive(item) ? ' is-active' : ''}`, isActive(item)))}
                    </div>
                </div>;
            })}
            {settings && <div className="wh-group-nav__quick">{renderLink(settings, `wh-group-nav__link wh-group-nav__link--quick${isActive(settings) ? ' is-active' : ''}`, isActive(settings))}</div>}
        </nav>
    );
}
