'use client';

/**
 * The feed's categories as a side menu from 768px up (SideMenu): each with
 * its icon. On a phone the categories are the row of pills under the
 * search bar instead, which have no icons, and this is not shown.
 */

import { CATEGORY_LABELS, type Category } from '@snt/core';
import { CategoryIcon, GridIcon } from '@snt/ui/icons';
import { SideMenu } from '@/components/SideMenu';

const iconProps = (on: boolean) =>
  on ? { size: 20, filled: true, style: { margin: '0 -1px' } } : { size: 18 };

export function CategorySide({
  categories,
  active,
  onChange,
}: {
  categories: (Category | 'all')[];
  active: Category | 'all';
  onChange: (value: Category | 'all') => void;
}) {
  return (
    <SideMenu
      title="Categories"
      active={active}
      onChange={onChange}
      items={categories.map((value) => ({
        value,
        label: value === 'all' ? 'All' : CATEGORY_LABELS[value],
        // The chosen one solid and a size up, as on the type tabs, centred
        // where the smaller one sits so its label does not move.
        icon:
          value === 'all' ? (
            <GridIcon {...iconProps(value === active)} />
          ) : (
            <CategoryIcon category={value} {...iconProps(value === active)} />
          ),
      }))}
    />
  );
}
