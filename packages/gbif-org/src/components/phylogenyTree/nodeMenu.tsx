import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdownMenu';
import { type LinkData } from '@/reactRouterPlugins/dynamicLink';
import { forwardRef } from 'react';
import { Link, type To } from 'react-router-dom';

/** What DynamicLinkPresentation draws (a plain anchor for an href, the router's Link otherwise), but taking a ref: the menu items of
 *  Radix, which focus them with the arrow keys, need one. */
const LinkAnchor = forwardRef<
  HTMLAnchorElement,
  { linkData: LinkData } & React.AnchorHTMLAttributes<HTMLAnchorElement>
>(({ linkData, ...props }, ref) =>
  linkData.type === 'href' ? (
    <a ref={ref} href={linkData.to as string} {...props} />
  ) : (
    <Link ref={ref} to={linkData.to as To} {...props} />
  )
);
LinkAnchor.displayName = 'LinkAnchor';

/** One line of the node menu: a link (a real anchor, so hover, right click and Ctrl/Cmd click work), or an action. */
export type NodeMenuEntry = {
  id: string;
  label: string;
  /** Small notes after the label, e.g. the match issues of a taxon. */
  chips?: string[];
  link?: LinkData;
  onSelect?: () => void;
};

export type NodeMenuState = { x: number; y: number; title: string; entries: NodeMenuEntry[] };

/**
 * What a click on a tip or a clade offers, as a menu at the click (x, y in px inside the nearest positioned ancestor). A React menu
 * rather than the viewer's own node menu, so that its links are DynamicLinks.
 */
export function NodeMenu({
  menu,
  onClose,
  onCloseAutoFocus,
}: {
  menu: NodeMenuState | null;
  onClose: () => void;
  onCloseAutoFocus: () => void;
}) {
  if (!menu) return null;
  return (
    <DropdownMenu open onOpenChange={(open) => !open && onClose()}>
      <DropdownMenuTrigger asChild>
        <span
          aria-hidden="true"
          className="g-pointer-events-none g-absolute g-h-px g-w-px"
          style={{ left: menu.x, top: menu.y }}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="g-min-w-48"
        aria-label={menu.title}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          onCloseAutoFocus(); // back to the tree, not to the invisible anchor
        }}
      >
        <DropdownMenuLabel className="g-max-w-xs g-truncate g-text-xs g-font-medium g-text-slate-500">
          {menu.title}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {menu.entries.map((entry) => {
          const content = (
            <>
              {entry.label}
              {entry.chips?.map((chip) => (
                <span
                  key={chip}
                  className="g-ms-2 g-rounded-full g-bg-amber-100 g-px-2 g-text-xs g-text-amber-800"
                >
                  {chip}
                </span>
              ))}
            </>
          );
          return entry.link ? (
            <DropdownMenuItem key={entry.id} asChild>
              <LinkAnchor linkData={entry.link} className="g-cursor-pointer">
                {content}
              </LinkAnchor>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={entry.id} onSelect={entry.onSelect}>
              {content}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
