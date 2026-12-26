import type { FlashTypes } from "../types";
import { usePayload } from "../app";
import { defineComponent, h, PropType, SlotsType, VNodeChild, type DefineComponent } from "vue";

export interface FlashProps {
    /**
     * Restrict to this specific flash type.
     */
    type?: FlashTypes;
}

export interface FlashSlots {
    /**
     * Render a flash message with its type and text.
     * @param props 
     */
    default(props: { type: FlashTypes, message: string }): VNodeChild;
}

export const Flash: DefineComponent<
    FlashProps,
    {}, {}, {}, {}, {}, {}, {}, string, any, any,
    FlashSlots
> = defineComponent({
    /**
     * Internal Name
     */
    name: "LaikaFlash",
    
    /**
     * Component Properties
     */
    props: {
        type: {
            type: String as PropType<string>,
            required: false
        },
    },
    
    /**
     * Component Slots
     */
    slots: Object as SlotsType<{
        default: (props: { type: FlashTypes, message: string }) => VNodeChild,
    }>,

    /**
     * Display flash messages from the current page.
     * @param props
     * @param param
     * @returns
     */
    setup(props, { slots }) {
        const payload = usePayload();
        
        // Render
        return () => {
            const flash = payload.page.value.flash;
            if (props.type != null && !(props.type in flash)) {
                return null;
            }
            if (!slots.default) {
                return null;
            }

            const children: VNodeChild[] = [];
            for (const [type, value] of Object.entries(flash)) {
                if (props.type != null && props.type !== type) {
                    continue;
                }

                const messages = Array.isArray(value) ? value : [value];
                for (const message of messages) {
                    children.push(slots.default({ type: type as FlashTypes, message }));
                }
            }

            return children.length > 0 ? h('div', { }, children) : null;
        };
    }
});
