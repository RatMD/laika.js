import {
    type PropType,
    type SlotsType,
    type VNodeChild,
    defineComponent,
    computed,
    h,
} from "vue";
import { useOctober } from "../plugins/use-october";
import { payload } from "../state";
import { canFollow } from "../navigation";
import { useRouter } from "../plugins/use-router";

export type LinkTarget = "_self" | "_blank" | "_parent" | "_top" | (string & {});

export interface LinkProps {
    /**
     * The OctoberCMS page name (preferred way).
     */
    page?: string;

    /**
     * Additional OctoberCMS page parameters.
     */
    params?: any;

    /**
     * Persistence
     */
    persistence?: boolean;

    /**
     * The relative path or absolute URL.
     */
    link?: string;

    /**
     * The desired link target.
     */
    target?: LinkTarget;
}

export interface LinkSlots {
    default?: () => VNodeChild;
}

/**
 * Normalize relative path
 * @param path 
 * @returns 
 */
function normalizeRelative(path: string): string {
    return path.replace(/^\/+/, "");
}

export const Link = defineComponent({
    /**
     * Internal Name
     */
    name: "LaikaLink",

    /**
     * Don't inherit non-declared attributes
     */
    inheritAttrs: false,

    /**
     * Component Properties
     */
    props: {
        page: { 
            type: String as PropType<string>, 
            required: false 
        },
        params: { 
            type: Object as PropType<object>, 
            default: {},
            required: false 
        },
        persistence: { 
            type: Boolean as PropType<boolean>,
            default: true, 
            required: false 
        },
        link: { 
            type: String as PropType<string>, 
            required: false 
        },
        target: { 
            type: String as PropType<LinkTarget>, 
            required: false 
        },
    },
        
    /**
     * Component Slots
     */
    slots: Object as SlotsType<{
        default: (props: any, attrs: any) => VNodeChild,
    }>,

    /**
     * Resolve the link destination and handle Laika navigation.
     * @param props
     * @param param
     * @returns
     */
    setup(props, { slots, attrs }) {
        const october = useOctober();
        const router = useRouter();

        // States
        const resolvedUrl = computed(() => {
            if (props.page && props.page.trim().length) {
                const page = props.page.trim();
                const url = october.page(page, props.params, props.persistence);

                if (!url) {
                    console.warn(`[LAIKA] Unable to resolve October page "${page}".`);
                    return "#";
                } else {
                    return url;
                }
            }

            const raw = (props.link ?? "").trim();
            if (!raw) {
                return "#";
            }

            return /^(?:[a-z][\w+.-]*:|\/\/|#|\?)/i.test(raw) ? raw : october.app(normalizeRelative(raw));
        });
        const isUnresolved = computed(() => Boolean(props.page?.trim()) && resolvedUrl.value === "#");

        /**
         * Keep browser actions intact until the link is eligible for a router visit.
         * @param event 
         * @returns 
         */
        function onVisit(event: MouseEvent): void {
            if (isUnresolved.value) {
                event.preventDefault();
                return;
            }

            const link = event.currentTarget;
            const page = props.page?.trim().toLowerCase();
            if (page && payload.value?.october?.pages[page]?.vue === false) {
                return;
            }
            if (!(link instanceof HTMLAnchorElement) || !canFollow(event, link)) {
                return;
            }
            
            event.preventDefault();
            const href = link.href;
            void router.get(href).catch(() => window.location.assign(href));
        }

        // Render
        return () => {
            const customProps: Record<string, unknown> = {
                ...attrs,
                href: resolvedUrl.value,
                target: props.target,
                "aria-disabled": isUnresolved.value || undefined,
            };
            customProps.onClick = attrs.onClick ? [attrs.onClick, onVisit] : onVisit;

            const children = slots.default ? slots.default(customProps, attrs) : undefined;
            return h("a", customProps, children || void 0);
        };
    },
});
