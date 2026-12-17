// models/NavbarItem.ts
import mongoose, { Document, model, Schema, Types } from "mongoose";

export interface INavItem extends Document {
  user_id: Types.ObjectId;
  item_name: string;
  order: number;
  /**
   * Optional explicit destination (`/about`, `#section`, `https://…`).
   *
   * Absent on legacy records — the public header then derives the link from
   * `item_name`, exactly as it always has. When present it wins, which is how
   * a menu entry points at a custom CMS page's real URL instead of a
   * label-derived guess.
   */
  href?: string;
  sub_items: Types.ObjectId[];
}

const NavItemSchema = new Schema<INavItem>(
  {
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    item_name: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
    href: { type: String, trim: true },
    sub_items: [{ type: Schema.Types.ObjectId, ref: "SubNavItem" }],
  },
  { timestamps: true }
);

export const NavbarItem = model<INavItem>("NavbarItem", NavItemSchema);