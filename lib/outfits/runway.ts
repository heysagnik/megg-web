import type { Gender } from '@/lib/api'

/**
 * Curated runway cut-outs — transparent images of chosen outfits, shown in the
 * Shop-by-Outfit ring instead of the photos with a background.
 *
 * Each image lives on Cloudflare R2 at `<RUNWAY_CDN_BASE>/<gender>/<occasion>/<outfit id>.webp`
 * and is tied to its outfit by ID, so the panel always lists that outfit's own
 * products from the API. A listed outfit that the API can't serve whole
 * (inactive, or one of its products inactive) is skipped until it's fixed.
 * Occasions without a list keep the photo runway.
 *
 * Adding or changing a look:
 *  1. Export the cut-out to the shared canvas (below), name it `<outfit id>.webp`
 *     and upload it to the bucket under `circularRamp/<gender>/<occasion>/`.
 *  2. Add `{ id, v: 1 }` to the occasion's list — list order is runway order.
 *  3. Replacing an existing image? Bump its `v`: images are cached for a year,
 *     and the new version number makes every browser fetch the new file.
 *
 * Canvas: 700 × 1400 px (aspect 0.5), transparent, the person centred with
 * feet on the bottom edge and a little headroom — so every look stands alike.
 */

export interface RunwayCutout {
  /** Outfit ID in the outfits API. */
  id: string
  /** Image version — bump when the file is replaced. */
  v: number
}

/** Width / height of every cut-out canvas. */
export const RUNWAY_CUTOUT_AR = 0.5

export const RUNWAY_CUTOUTS: Record<Gender, Partial<Record<string, RunwayCutout[]>>> = {
  men: {
    barat: [
      { id: 'b30c9b4d-846d-4c0a-b725-96562eda01f5', v: 1 }, // The Black Affair
      { id: 'ac9af85c-9926-43d7-9ec4-9b621e014472', v: 1 }, // Grace Woven in Ivory
      { id: '98c2441f-d653-4fbb-9091-ad770a87daca', v: 1 }, // Black Never Goes Out of Style
      { id: '272a42cb-1979-457e-b633-d42bea9aa608', v: 1 }, // Own the Celebration
      { id: '3f4ba855-ffbd-4a35-93ee-3e484f6ff8c3', v: 1 }, // Ivory Garden Royale Indo-Western Set
    ],
    under999: [
      { id: '64a9a0a5-8846-446f-ab37-4da0c9b1a4b7', v: 1 }, // Green Checked Shirt With White Jeans
      { id: 'fa232311-b008-4b7e-850b-f5dac42d5fc8', v: 1 }, // Beige Polo T-Shirt With Black Jeans
      { id: '62547514-5c67-4518-9536-9ce719824e90', v: 1 }, // Black Shirt With Light Blue Jeans
      { id: 'c62e231f-01a7-4b03-9039-1277dba2fda4', v: 1 }, // Mint Green Striped Shirt Black Jeans
    ],
    clubbing: [
      { id: '207d1be6-0f90-481f-9ff6-bca1edf9802f', v: 1 }, // Light Blue Polo Shirt and Black Pant
      { id: '0c17c4ee-1eea-4714-afd2-39fca908c9f5', v: 1 }, // Brown Shirt and Off White Pant
      { id: '64badd0a-a276-41f5-829a-159cdf02a398', v: 1 }, // Classic Grey & Black
    ],
    reception: [
      { id: 'd23a88ac-9087-4bde-abd1-015cfd38bcb6', v: 1 }, // White Kurta with Patchwork Nehru Jacket
      { id: '9a820304-83cf-47d6-a856-f69994e6c368', v: 1 }, // Ivory Paisley Kurta with Off-White Nehru Jacket
      { id: 'fca6900e-1a5f-4dfa-aa28-0ce5223f9b5d', v: 1 }, // Taupe Silk Diamond Lattice Kurta
      { id: '527628ff-41fb-41c3-8f17-fb413b117358', v: 1 }, // Ivory Kurta with Maroon Nehru Jacket
      { id: '59bed4c9-6796-4691-9582-f8d18e4b4407', v: 1 }, // Black Geometric Mandala Kurta
    ],
    formal: [
      { id: 'c25c5abb-4b46-4f03-ae3d-5072e8c1e86a', v: 1 }, // White Shirt With Beige Pant
      { id: 'f67cd14d-cb6d-4e47-9779-6f8748c2abc7', v: 1 }, // Pink Shirt With Black Pant
      { id: '203210d3-256d-46b0-90d6-835132f64bc1', v: 1 }, // Brown Shirt With Black Pant
      { id: '513a0802-b0aa-4036-bdbe-485e32bb7927', v: 1 }, // Black Shirt With Beige Pant
      { id: 'fea64e9c-7a6a-4b1b-baed-45ab61264175', v: 1 }, // Green Shirt With Black Pant
      { id: '17ef8388-c3b7-44c7-944b-8e256ee43d9e', v: 1 }, // Black Shirt With Black Pant
      { id: '45ef8cae-4c0c-48d3-813e-d24653c453a5', v: 1 }, // Pink Shirt With Grey Pant
      { id: 'b1ab4ffe-9053-4fc7-992b-9026f6251c0a', v: 1 }, // Brown Shirt With Beige Pant
      { id: '8e3278a3-ef3c-400b-94a9-bd859a29bc28', v: 1 }, // Wine Shirt With Grey Pant
      { id: 'c3ed4400-efbe-4d9c-8258-4420fd9e96aa', v: 1 }, // White Shirt With Black Pant
      { id: 'c11cd2b4-a605-493d-a4e2-a885e16b5fc2', v: 1 }, // White Shirt With Grey Pant
      { id: '90f0c31f-4d4b-42cb-9f88-28a54200d799', v: 1 }, // Pink Shirt With Black Pant (dusty rose)
      { id: 'a8347fe0-5396-48c9-8b99-4a732c071c65', v: 1 }, // Black Shirt With Grey Pant
    ],
    luxury: [
      { id: 'f157c728-9548-4cf9-9744-a25b86a55ed1', v: 1 }, // Olive Shirt & Charcoal Pant
      { id: '13c155c4-00bc-4be6-96db-1f2ccdedfef9', v: 1 }, // Maroon Geometric Shirt & Black Baggy Jeans
      { id: '7dda13fb-1112-44b8-9595-d64d3b34dd21', v: 1 }, // Black Floral Shirt & Black Baggy Jeans
      { id: '478b7470-ad8d-47fb-99f4-d18c6ee441da', v: 1 }, // Beige Resort Shirt & Black Baggy Jeans
      { id: 'e1adc949-f95f-4737-8702-88a883b871d1', v: 1 }, // Brown Paisley Shirt & Black Baggy Jeans
      { id: '20ab9c82-99ac-4349-a79f-a36320c306a1', v: 1 }, // Dusty Pink Shirt and White Baggy Jeans
      { id: '9af0923f-cc24-4825-a1fc-61b373180118', v: 1 }, // Sky Blue Pinstripe Graphic Shirt with White Jeans
      { id: 'c1f43f54-8b69-4888-8a35-706ec2544d77', v: 1 }, // Off-White Baseball Shirt and Black Baggy Jeans
      { id: 'd317b84b-da60-4a0b-b5d8-946a50b55150', v: 1 }, // White Floral Shirt & Black Baggy Jeans
      { id: 'e150c54e-7edd-47a0-ad23-fddf3d603004', v: 1 }, // Black Paisley Shirt & Black Baggy Jeans
      { id: '425fee2b-a55c-46c2-aff0-731b4e6ada34', v: 1 }, // Cream + Maroon Ivory Print Shirt And Nude Cream Jeans
      { id: 'b0ee422e-9116-463c-9d18-0aeba14695dc', v: 1 }, // Brown Jacquard Shirt and Cream Pleated Trousers
      { id: '213ebb55-4432-4aad-974c-5100db8d4664', v: 1 }, // Black Checkered Shirt & Black Baggy Jeans
      { id: 'd3d027b2-b671-4ae4-a0a3-a51805032dba', v: 1 }, // Light Sage Green Shirt and Black Baggy Jeans
      { id: '762bd855-c672-413e-9a3f-fc55e805cab9', v: 1 }, // White Formal Shirt & Grey Pant
    ],
    mehndi: [
      { id: '12490bf2-b355-498d-b2df-b412d02259e6', v: 1 }, // Forest Green Schiffli Mirror Work Kurta
      { id: 'a2d4940a-8397-4857-abb6-ac14f154d632', v: 1 }, // Olive Green Embroidered Daman Border Kurta
      { id: '75fac756-34e9-437b-9c08-0dfcdddcac74', v: 1 }, // Rust Brown Floral Printed Striped Kurta
      { id: '438d0168-e256-4383-a227-9683f09cf148', v: 1 }, // Parrot Green Foil Print Striped Kurta
      { id: '06edd6c7-d6ae-4062-ac86-a62e21db5d88', v: 1 }, // Parrot Green Mirror Work Textured Kurta
      { id: '2d6b08ce-f88b-4bbe-9219-1ad4690c8774', v: 1 }, // Sea Green Chikankari Embroidered Kurta
      { id: '6db8e975-adba-4acf-bf53-c172f9851769', v: 1 }, // Parrot Green Bandhani Print Kurta
      { id: 'c2149cd5-d6c6-4501-998d-b41cca6eab2d', v: 1 }, // Green Floral Print Kurta
      { id: '7b5084b1-47dd-4a9b-8694-699940070e56', v: 1 }, // Green Botanical Print Kurta
      { id: '80819233-238b-4a62-9df9-2af49d75e2dd', v: 1 }, // Sage Green Thread Embroidered Yoke Kurta
      { id: 'b976fe44-2886-4b3e-a4c5-f2db12dcea76', v: 1 }, // Parrot Green Mirror Work Nehru Jacket Kurta Set
      { id: '08944cbb-bd77-448f-9a80-b3724b3e4144', v: 1 }, // Ivory Kurta with Mint Green Long Open Jacket
      { id: '390ace96-df98-41e7-aad3-49bcd553375e', v: 1 }, // Dark Green Floral Jaal Striped Kurta
      { id: '98b32824-cd3a-48aa-93fd-c751cd0f9d3f', v: 1 }, // Green Geometric Printed Straight Kurta
      { id: 'ce7820f1-ab6c-4008-8ef5-d6d1b0ee8f25', v: 1 }, // Green Diamond Textured Embroidered Kurta
      { id: '32265137-7700-4725-bc5f-ad00389e7a48', v: 1 }, // Forest Green Mirror Motif Striped Kurta
    ],
    haldi: [
      { id: '4c091c74-5a5c-42b2-8dac-1604f4e32b65', v: 1 }, // Mint Printed Kurta
      { id: '116ff738-da0b-4edb-bf2a-36a9d871b554', v: 1 }, // Pink Designer (ombre) Kurta
      { id: '75edb3ca-f135-4382-9e4e-f53154a46b51', v: 1 }, // Black Printed Kurta
      { id: '6a4e4c0f-969b-4e49-802f-8e953989f9d4', v: 1 }, // Cream Printed (paisley) Kurta
      { id: '5d73c54a-7334-42eb-ab67-971ce7a76ec6', v: 1 }, // Pink Printed Kurta
      { id: '40386900-2f18-4896-8422-1590699965dd', v: 1 }, // Cream Embroidered Printed Kurta
      { id: 'a313dba8-62cf-48e9-ad04-07c6251825e8', v: 1 }, // Cream Kurta with Floral Nehru Jacket
      { id: '2da264dd-ae4d-4066-89fb-a57b08d88152', v: 1 }, // Pink Kurta with Multicolor Nehru Jacket
      { id: '1b81ff09-abd3-4401-ad1f-e6fa3d530345', v: 1 }, // Cream Embroidered Kurta with White Pajama
      { id: '5ded1b66-55d2-4d0d-8548-87e90d9b5460', v: 1 }, // Yellow Textured Kurta With White Pajama
      { id: 'f9fd8a51-a963-42f6-9e3c-866639d8cac8', v: 1 }, // Olive Green Kurta with White Pajama
      { id: 'cb1dd38f-3dd3-43f3-98c5-2681e7f414b6', v: 1 }, // Light Blue Printed Kurta with White Pajama
      { id: '23719ac3-ac0a-4c74-b144-cb10a6e8c4ff', v: 1 }, // White Ethnic Printed Kurta with White Pajama
      { id: '34bc969e-9a74-4bcb-8c2a-cf40a82e9c94', v: 1 }, // Yellow Embroidered Kurta with White Pajama
      { id: '0bd8e0b2-67c0-481e-9d79-a4b9809be3e3', v: 1 }, // Baby Pink Kurta with White Pajama
      { id: '9b312c83-e766-4144-9098-79766c6b49ad', v: 1 }, // White Kurta with Gold Pajama and Floral Nehru Jacket
    ],
    oldmoney: [
      { id: '70d3de11-c04e-4be1-a682-be7873862180', v: 1 }, // Purple T-Shirt With Black Pant
      { id: '83a1a110-e8a6-4e08-89f5-330521f4c7b3', v: 1 }, // Grey Polo T-Shirt With Black Pant
      { id: 'b432f80b-f2bb-4324-bbd2-cbfb58752008', v: 1 }, // Yellow (striped) Shirt With Navy Blue Pant
      { id: 'ca86604a-caa1-4edb-b583-e6dda300b763', v: 1 }, // White Shirt With Green Pant
      { id: '96f58b0c-e621-4bf1-8a30-89ceb26ca05d', v: 1 }, // White Shirt With Navy Blue Pant
      { id: 'cf520597-a4d5-4723-8735-de1220479093', v: 1 }, // Pink Shirt With White (cream) Pant
      { id: 'b3b6bc39-d47b-4b4e-a8a7-b30a5c1f3856', v: 1 }, // Beige Shirt With Beige Pant
      { id: '01108705-8bf6-4cf5-807e-993e0f602e78', v: 1 }, // White T-Shirt With Beige Pant
      { id: '61608756-6b07-4ba2-98d4-e818d33d1e84', v: 1 }, // White T-Shirt With Brown Pant
      { id: '915a5b7f-3d29-4a2a-a79e-458780a45852', v: 1 }, // Purple Shirt With Grey Pant
      { id: '23d87338-6e86-4f25-8b6d-87fa1026fd66', v: 1 }, // Navy Blue Shirt With Navy Blue Pant
      { id: '91e80ffc-4c33-47b2-99d8-2392577757ae', v: 1 }, // White T-Shirt With Grey Pant
      { id: '80f16d4c-7db5-4af4-9016-c521b9a26157', v: 1 }, // Green Shirt With White Pant
      { id: 'f8063a41-e6da-4ddc-826a-9dd39001e598', v: 1 }, // Rust Pink Shirt With Beige Pant
      { id: '353e9c56-0245-4cfe-b573-b8f720d9ca4c', v: 1 }, // Brown Shirt With Brown Pant
      { id: '6aac1ef9-af28-4c47-ba06-0adee289d9c4', v: 1 }, // Pink Shirt With Beige Pant
    ],
    gym: [
      { id: '75998b3d-98b5-4777-936b-8c88454c03fa', v: 1 }, // Ghost Mode (black graphic tee, white track pants)
      { id: 'c456563f-c403-4a86-b3da-a7775a9c7e9d', v: 1 }, // Sand Fade (red tank)
      { id: '6ba50620-7778-4512-8840-e6175b4d5b99', v: 1 }, // Midnight Flow (blue tee, printed joggers)
      { id: 'b074a66d-47f9-4e5e-9320-29003aabccc8', v: 1 }, // Urban Steel (black tank)
      { id: 'a6d573b4-be68-42d2-8f73-6384d245d0bd', v: 1 }, // Classic Motion (white tee, shorts)
      { id: '28805421-d15a-4f04-bd28-5f197ae4ce34', v: 1 }, // Skyline Drift (black tee, beige shorts)
      { id: 'e66ba4d7-3d61-4fa8-ad47-5b5a178059f4', v: 1 }, // Shadow Heat (cream tee, track pants)
      { id: 'ff4aa376-92bf-4b73-a062-53e5f3b7c776', v: 1 }, // Desert Drift (black tank, beige joggers)
      { id: 'aab4f0fb-38fa-4e22-b72b-40e3426fd505', v: 1 }, // Neutral Runner (red graphic tee, white shorts)
      { id: 'a45337da-4b3d-4b59-8ab7-bf1d9488717e', v: 1 }, // Sandstorm Street (beige tee, black track pants)
      { id: '571ada9e-4dd6-4767-892b-77dfcd4d9c34', v: 1 }, // Vintage Lane (pink tee, black shorts)
      { id: '3ec922a9-46b0-4d1a-b37b-e48b524d9a8a', v: 1 }, // Ghost Mode (sage tee, black track pants)
      { id: 'b1412ba1-f456-44de-b428-d58f85cbf32b', v: 1 }, // Urban Edge (black tee, green joggers)
      { id: 'c8895c43-04ee-4461-92e3-22315fbb088d', v: 1 }, // Midnight Academy (maroon tee, striped track pants)
      { id: 'eef12011-778c-4503-a897-468cd391dcd5', v: 1 }, // Dune Mist (white tee, black joggers)
      { id: '90385810-06fd-4988-b38e-b94ed4d597ab', v: 1 }, // Sandstone Flow (black tee, black shorts)
    ],
    winter: [
      { id: '106cd147-5dab-44bd-86a0-83538e059a6e', v: 1 }, // Dark Brown Sweater With Khaki Jeans
      { id: '94df05d0-9b47-4b14-a3bb-c394d8d2243b', v: 1 }, // Ombré Knit Sweater (pink, blue jeans)
      { id: '4e0e8d62-3e70-4373-9d22-e22e8b214938', v: 1 }, // Color-Block Sweater (cream pants)
      { id: 'ac145c39-7a11-4c91-ab99-f1dc18fd2f1e', v: 1 }, // Dark Blue Denim Shirt and Black Baggy Jeans
      { id: 'c9e4ae6e-4800-4343-8953-0bae57bfaf10', v: 1 }, // Monochrome (black knit, cream pants)
      { id: 'b8a45f24-4974-4a58-be34-9007fb617bd3', v: 1 }, // Black Sweater (ripped jeans)
      { id: '37e138bf-92ea-4e22-a68f-f914d16b1b39', v: 1 }, // Mint Gradient Knit Sweater With Cream Jeans
      { id: '52496bdb-c108-4df1-a789-7cde8d5ad0df', v: 1 }, // Pink Sweater
      { id: '17ad94c7-a754-4ac1-9e7b-d06a7812e649', v: 1 }, // Pastel Blue and Cream Studio Look
      { id: '6f83b11a-79ae-4797-8ba8-3252ff54b992', v: 1 }, // Modern Teal Sweater With Light Grey Jeans
      { id: 'd07426a3-558e-40e0-a78b-9523af0553e2', v: 1 }, // Modern Monochrome Knitwear Look
      { id: '8b98888b-325e-45a0-87cc-f4ac63a38e8c', v: 1 }, // Minimalist Grey Sweater And Black Jeans
      { id: '0a929270-a12b-4b8f-8a79-4b5cfb7a7f39', v: 1 }, // Textured Cream Sweater with Brown Baggy Jeans
      { id: '046761ed-768a-41ba-8d80-125a3a08d588', v: 1 }, // Brown & Beige Plaid Overshirt and Cream Baggy Jeans
      { id: 'd53a1b1a-6cf0-4017-983d-ccfa1eb6ff17', v: 1 }, // Minimalist Olive Knit Streetwear Look
      { id: '87991076-529b-4c9f-a37e-b4977f83db52', v: 1 }, // Minimal Navy Sweater With Grey Jeans
    ],
    beach: [
      { id: '56d38dce-c2ef-4250-a3b3-1b3f36e7f9aa', v: 1 }, // White Floral Resort Shirt & White Shorts
      { id: '5a250c7b-5372-44e5-ad31-a3001465f821', v: 1 }, // White Knit Resort Shirt with Light Grey Trousers
      { id: '33385832-bf54-4c5d-af29-7854a996240e', v: 1 }, // White Abstract Print T-Shirt with Sage Cargo Shorts
      { id: 'db0dba3c-818a-4296-bd36-1d2f5990f3c9', v: 1 }, // Salmon Pink Graphic Tee with Charcoal Cargo Shorts
      { id: '0047da9e-80cd-4a18-b646-85e4b7d5dcc0', v: 1 }, // Beige Palm Embroidered Cuban Shirt & White Shorts
      { id: '01541461-ccf1-49f2-91d4-45f5dccb2f13', v: 1 }, // Royal Blue Oversized T-Shirt & Beige Shorts
      { id: 'b8a2daca-e425-489f-b67b-02b47bc2290b', v: 1 }, // Beige Cuban Shirt & Beige Trousers
      { id: '081a6a20-22ea-407b-ae16-fb219fd72d60', v: 1 }, // Grey Graphic T-Shirt & Beige Shorts
      { id: 'ddd67cf5-c8aa-4be3-9651-ebf024836ccb', v: 1 }, // Beige Resort Shirt with Green Shorts
      { id: '63c2cc45-2b00-4427-92bc-a00513b5f677', v: 1 }, // Green Cuban Shirt & Black Cargo Shorts
      { id: 'c1f0fe2c-1c10-4392-9fd2-b29c591db8ed', v: 1 }, // Beige Oversized T-Shirt With Sky Blue Shorts
      { id: 'a5309da9-7676-4f9b-92b2-372467862dca', v: 1 }, // Beige Cuban Shirt & Beige Linen Trousers
      { id: 'f4dbca2d-943a-48c6-94a7-73525b9dd382', v: 1 }, // Dark Brown Zip-Up Shirt & Beige Cargo Shorts
      { id: '8213d390-807c-47c1-8162-37da64fc400a', v: 1 }, // Light Blue Cuban Shirt & White Shorts
      { id: '7978bb3b-6b3b-4bea-9df3-a824e60808d1', v: 1 }, // Light Blue Denim Shirt & Beige Cargo Shorts
      { id: 'a647b86f-74d9-47c0-97b8-2ec06a5bae3c', v: 1 }, // Beige Full Sleeve Shirt & Light Blue Denim Shorts
    ],
    party: [
      { id: 'c6553c77-7ccc-4dd4-8cf5-fbc0645ef31a', v: 1 }, // Silver Marble Print Shirt & Black Pleated Trousers
      { id: 'f276ec34-6cf3-433a-94a3-f79b8f5450fa', v: 1 }, // White Floral Print Shirt and Black Pant
      { id: '3161af8f-365d-4b83-b4fd-c5a457f5bf74', v: 1 }, // Black Textured Shirt & Black Baggy Jeans
      { id: 'de1c98af-b8dd-411c-97ee-d622e5ce62a3', v: 1 }, // Dark Brown Textured Shirt And Dark Blue Wide-Leg Jeans
      { id: '8c35f5db-f625-4cdc-92e2-102561d94e13', v: 1 }, // Light Yellow Shirt and Black Baggy Jeans
      { id: '9ec88415-5493-4c47-b393-38de7bbe05fb', v: 1 }, // Burgundy Shirt and Beige Pant
      { id: '41724c42-c450-48c6-b1bf-326d06cd79e6', v: 1 }, // Light Blue Printed Shirt and White Pant
      { id: 'c3cdcfd0-7cb5-4be5-a5a6-ee7339f4bf8b', v: 1 }, // Olive Green Printed Shirt and White Baggy Jeans
      { id: '22d3a850-e2bd-492f-85cc-0643721369a0', v: 1 }, // Black Textured Satin Shirt and Off-White Pleated Trousers
      { id: '7490e314-b053-46f6-82d9-e392d62fc6b0', v: 1 }, // Maroon and Black Checked Shirt and White Baggy Jeans
      { id: '7839c0db-db46-4389-8013-24136fe835f6', v: 1 }, // Gold Satin Shirt and Black Pleated Trousers
      { id: '930c8183-a95c-4dc0-a9ef-01ade491bd0e', v: 1 }, // Pink Shirt With Grey pant
      { id: 'c578df29-2b36-4814-aca5-9c50c20a73f1', v: 1 }, // Brown Shirt and Black Baggy Jeans
      { id: '12026b85-995d-4aaf-80bc-ad317bb83144', v: 1 }, // Beige Check Shirt and White Baggy Jeans
      { id: '99d18fc5-2cc6-4d5e-b92b-dc22d243e96f', v: 1 }, // Silver Satin Shirt and Black Pleated Trousers
    ],
    wedding: [
      { id: '911f921c-82d3-43d2-8e09-94071caab38e', v: 1 }, // Dark Green Printed Kurta White Pyjama Set
      { id: '56142b96-f0a3-4dd1-8715-72448e97c72c', v: 1 }, // Black Kurta with White Pyjama and Cream Dupatta
      { id: '1c50b7d2-bb12-4a0d-beb4-86dbaf563507', v: 1 }, // Navy Blue Nehru Jacket with Off-White Kurta and Pyjama
      { id: '3477ea46-874b-4051-99dc-bf39ea9270e3', v: 1 }, // Pink Kurta & White Pajama
      { id: '33efa82a-68ed-4c39-bd17-df26e3dcf211', v: 1 }, // Lavender Kurta with White Pajama
      { id: '3f16efca-b186-4c20-a8a2-098a1e30ebeb', v: 1 }, // Beige Kurta & White Salwar
      { id: '84f0532a-9e92-4941-b62d-08d9602de091', v: 1 }, // White and Blue Kurta with White Pajama
      { id: 'f4684f8f-c6d2-47dd-9fe5-c7687b6157f2', v: 1 }, // Grey Kurta with White Pajama
      { id: 'aaecb071-1d47-4a0a-8906-ad3d43f84838', v: 1 }, // Green Multi-Color Embroidered Kurta Pyjama with Dupatta Set
      { id: '5bb10ab5-c61e-45e8-9f45-81b92d9c51d5', v: 1 }, // Lavender Embroidered Kurta Pyjama with Dupatta Set
      { id: '7d75d9c1-385d-4650-b6a9-f29a18d5b5a3', v: 1 }, // Cream Kurta with White Pajama and Gold Dupatta
      { id: 'f157bd78-aa06-4b51-9c97-833f96632593', v: 1 }, // Grey & White Kurta
      { id: 'b30c9b4d-846d-4c0a-b725-96562eda01f5', v: 1 }, // The Black Affair
      { id: '22f3d3a9-7884-43f1-96af-b9b4bb5f3641', v: 1 }, // Just White Thing Kurta
      { id: 'cb858f35-7657-4899-8a19-399c3611176c', v: 1 }, // Red Kurta with White Pajama
    ],
    layering: [
      { id: '5c21b515-2cf1-4fac-975e-26f5e11598dd', v: 1 }, // Shirt Dark Olive with Pant color Ivory / Cream Beige
      { id: 'f20867bb-7eec-473c-8e6b-5d44ea704cf1', v: 1 }, // White Ombre Shirt & Black Baggy Jeans
      { id: 'fde5ddd2-03c9-4b88-8955-cbabf5aaa1d9', v: 1 }, // Navy Blue & White Shirt & Black Baggy Jeans
      { id: '520d1b25-0d58-4385-8e3c-932927eb4ef8', v: 1 }, // Cream Printed Shirt & Black Baggy Jeans
      { id: '72a5971e-cd9a-4f5b-a452-22a45dc3f2f0', v: 1 }, // Brown Shirt & Black Baggy Jeans
      { id: 'f533604d-a94a-4c53-b981-78a8b33e1059', v: 1 }, // Dark Brown Shirt and Beige Baggy Jeans
      { id: '26f482cd-68e9-4a2a-8226-08ba7b8e3a4e', v: 1 }, // Brown Check Overshirt and Black Baggy Jeans
      { id: '68ecf677-3417-40f9-9a07-978abb9e3447', v: 1 }, // Blue Plaid Shirt with White Baggy Jeans
      { id: '29a22b01-b31f-4003-a472-2d2806653a33', v: 1 }, // Light Pink Shirt and Black Baggy Jeans
      { id: 'c1c1c22d-2690-401b-99af-2ab298b687a4', v: 1 }, // Rust Orange Shirt and Black Baggy Jeans
      { id: 'd0744ba1-c572-45a6-a78c-e14fae7ba90a', v: 1 }, // Shirt Olive Tie-Dye with Pant color Ivory / Cream Beige
      { id: '30733e7d-014f-43be-9d36-03cd5dcef02b', v: 1 }, // Jacket Off White with Pant color Light Blue Denim
      { id: '093d4acf-3d40-41f1-8bbb-d9eb68005433', v: 1 }, // Jacket Black with Pant color White
      { id: '1c70c154-63a9-49f5-90d2-74a750d7b4b7', v: 1 }, // Sky Blue & White Checked Shacket and Light Blue Baggy Jeans
      { id: 'aa525528-53bc-4337-be14-cf5705c347b0', v: 1 }, // Dark Green Oversized Shirt with White Wide-Leg Jeans
      { id: '473ef261-71c0-47c1-a215-1e09e42e03b2', v: 1 }, // Black Utility Shirt and Black Baggy Jeans
    ],
    summer: [
      { id: 'f9209e60-2756-4d9a-bfc3-d4b8d3a5dd58', v: 1 }, // White Shirt and Beige Pant
      { id: 'e9a35b09-a0b1-4381-87c5-3f2e489f7000', v: 1 }, // Pink Shirt and Off-White Pant
      { id: '1a453254-ee09-4720-bd61-28e939822020', v: 1 }, // Botanical Print Shirt & Off-White Pant
      { id: 'f68cbdab-a07d-4ae7-87d2-02b2754446f1', v: 1 }, // Black Floral Embroidered Shirt & Grey Pant
      { id: 'dedcd908-4959-4d37-880b-c81b4821cd3b', v: 1 }, // Shirt Off White / Ivory and Pant color Beige
      { id: '660161fb-a891-4c3d-932a-f28c81bd9d94', v: 1 }, // Grey Abstract Print Shirt and Black Pant
      { id: 'b44151ff-8c4b-43f1-9d4f-3aaf262c5ea8', v: 1 }, // Dusty Rose Abstract Print Shirt and Black Pant
      { id: '9c6e775a-897e-4748-bf29-f8589a430590', v: 1 }, // Grey Marble Print Shirt & Cream Pleated Trousers
      { id: 'b9b6f0a2-23ba-4106-b205-b236c7aa868c', v: 1 }, // Light Blue Shirt and White Pant
      { id: '83d0c67e-6205-42a2-92e2-092d58a82d77', v: 1 }, // White Linen Shirt And Brown Wide-Leg Jeans
      { id: 'bf3cb2d4-7313-49c2-b90c-df1637cc31fa', v: 1 }, // Navy Blue Shirt And Off-White Straight-Fit Trousers
      { id: 'ba0323e7-efdc-4a64-8d7d-9f1c52a77568', v: 1 }, // Lavender Shirt and Black Pant
      { id: '2c06e532-c0d2-45cb-85e7-70867bb4e525', v: 1 }, // White Marvel Graphic T-Shirt And Black Wide-Leg Jeans
      { id: '3afde2db-f818-4519-aecd-0d1b756e68ad', v: 1 }, // Pistachio Green Shirt And Nude Cream Jeans
      { id: '16ffb950-edc7-4a5e-847e-ab9871279a8f', v: 1 }, // Off-White Cuban Collar Shirt And Cream Wide-Leg Trousers
      { id: '6950b70c-bc3b-4c0a-b489-616ad65ac116', v: 1 }, // Olive Green Shirt And Off-White Wide-Leg Jeans
    ],
  },
  women: {
    layering: [
      { id: '06a30a7c-c9ee-4a0d-9ceb-efd0c2cca1f0', v: 1 }, // Fuchsia Pink Peplum Top and Black Skinny Fit Trousers
    ],
    gym: [
      { id: '92ce93ef-f270-4d8b-9737-569df463bb72', v: 1 }, // Black Long-Sleeve T-Shirt & Light Grey Track Pants
    ],
    ethnic: [
      { id: '41dcd3c0-3b37-4af5-93ed-5c23a026b4d0', v: 1 }, // Red Embroidered Straight Kurta with Sharara Pants and Dupatta
    ],
    formal: [
      { id: '9a7dc0f2-1b37-4764-9d17-eecc4138b137', v: 1 }, // Coral Pink Striped Shirt & Off White Wide-Leg Trousers
      { id: '1ce919f9-d695-4cf9-b84b-36b50bee75d9', v: 1 }, // Olive Green Shirt & Black Wide-Leg Trousers
      { id: '2c362b14-9074-4aa5-9128-ed0fcfe90c4a', v: 1 }, // Mint Green Striped Shirt & Ivory Wide-Leg Trousers
      { id: '67a15d98-1504-4087-b857-388332bd28b9', v: 1 }, // Royal Blue Shirt & Black Mini Skirt
      { id: '1a2a541b-8003-4a27-a1c5-61e2ec63ee4d', v: 1 }, // Burgundy Satin Shirt & Cream Mini Skirt
      { id: '28e1475d-a971-43c9-8fee-ce7969cdcc04', v: 1 }, // Charcoal Grey Shirt & Beige Wide-Leg Trousers
      { id: 'bd32c1e9-7951-41c2-ac12-dd47653ec9c3', v: 1 }, // White Shirt & Pastel Blue Wide-Leg Trousers
      { id: 'ff0f7801-a7a4-45e3-9489-4313fcd3a37c', v: 1 }, // Butter Yellow Shirt & Chocolate Brown Wide-Leg Trousers
      { id: 'b893d769-e765-4033-bffa-68102a8d4614', v: 1 }, // Beige Striped Shirt & Charcoal Gray Wide-Leg Pants Set
      { id: 'fc9636e0-9362-42e2-95b0-d8d7f9d1f28f', v: 1 }, // Light Blue Striped Shirt & Navy Blue Wide-Leg Pants Set
      { id: 'aa307bb1-0a81-438c-818f-14da7f2298fc', v: 1 }, // Brown Striped Shirt & Brown Wide-Leg Pants Set
      { id: '9949fb07-9b58-4dab-8b51-285d3c9bbe4b', v: 1 }, // Pink Striped Shirt & Cream Wide-Leg Pants
      { id: '3877dd5a-3bd5-41f2-976f-a10bc2e2bbfc', v: 1 }, // Sage Green Floral Shirt & Cream Wide-Leg Pants
      { id: 'f3087705-5719-4aa3-a2f1-d6bc46dc4b28', v: 1 }, // Beige Embroidered Shirt and Black Wide-Leg Pants
      { id: 'cdd077d6-9ff2-43f0-ac5f-fd69008f3429', v: 1 }, // White Balloon-Sleeve Shirt & Grey Pinstripe Wide-Leg Trousers
      { id: '7ceb7dc8-aca7-495c-945f-2d45fc1655ea', v: 1 }, // Aqua Blue Striped Shirt & Light Grey Wide-Leg Trousers
    ],
    winter: [
      { id: 'e6123786-f4b8-4044-b90e-b0556c9f3519', v: 1 }, // Grey Fur-Collar Coat, Black Top and Black Wide-Leg Trousers
      { id: '3b543562-785d-4fdc-a556-a5cb186329e3', v: 1 }, // Rust Brown Belted Coat, Black Top and Black Leather Wide-Leg Trousers
      { id: '902a7ca3-fca0-4b94-88f9-2cffcfebefed', v: 1 }, // Camel Coat and Black Leggings
      { id: '215b5145-0b2a-4f19-8d79-397a28858e32', v: 1 }, // Brown Belted Coat and Black Wide-Leg Pants
      { id: '8eaae34e-d94f-4e48-960a-8a7078c13241', v: 1 }, // Black Leather Jacket, Grey Crop Top & Black Wide-Leg Jeans
      { id: 'd2b17fe0-4da2-4a7a-95c9-9d85f6c15a1d', v: 1 }, // Brown Leather Jacket, White Graphic T-Shirt & Black Ruched Skort
      { id: '5e238e00-8061-4e39-a4d5-84d642c9fe27', v: 1 }, // Black Leather Utility Jacket with Black Wide-Leg Trousers
      { id: '0f7eac41-bf43-443f-a855-bb1e18b522c9', v: 1 }, // Brown Sherpa Jacket, White Button-Up Shirt & Dark Blue Wide-Leg Jeans
      { id: 'fdb71149-6abb-4d59-a478-a611bafcabe6', v: 1 }, // Burgundy Long Coat and Dark Blue Wide-Leg Jeans
      { id: '626c7d1e-79ef-473a-ab37-fa0b71e19026', v: 1 }, // Charcoal Jacket and Blue Wide-Leg Jeans
      { id: '4ebcc468-df8b-4211-b4fe-0915c5bf1e29', v: 1 }, // Taupe Jacket and Black Wide-Leg Jeans
      { id: '904060d8-b1da-4b98-b541-d11c5ba04992', v: 1 }, // Black Long Coat and Light Blue Wide-Leg Jeans
      { id: 'a7ed05f0-5623-454e-8d7a-b1a70ece335a', v: 1 }, // Grey NYC Graphic Sweatshirt & Light Blue Wide-Leg Jeans
      { id: 'f10c45f1-d87e-4cc8-b941-69e2c8a8f371', v: 1 }, // White Striped Half-Zip Sweatshirt & Grey Asymmetric Denim Skirt
      { id: '192e4bb0-b4a2-4da9-a2dd-0ae6d88377d0', v: 1 }, // Black Graphic Hoodie & Grey Wide-Leg Jeans
      { id: 'e22284b2-5c46-4074-bfce-423418959812', v: 1 }, // Olive Green Metallic Jacket, Black Top & Black Wide-Leg Pants
    ],
    summer: [
      { id: '9081fb05-c7af-4ed0-a2fa-66db3a279321', v: 1 }, // Burgundy Tailored Vest & Charcoal Wide-Leg Pants
      { id: 'eba138d9-22b5-4aab-8887-f4586928395e', v: 1 }, // Blue Gingham Halter Peplum Top and White Wide-Leg Trousers
      { id: '398fb8f9-c595-4930-9ed1-0b6f42bb87f5', v: 1 }, // Blue Shell Print Tiered Maxi Dress
      { id: '51d21e33-dd85-47d0-ad34-dbbc9416bd69', v: 1 }, // Pale Yellow Off-Shoulder Top & Cream Denim Skort
      { id: 'a2674e3f-0eb7-4b68-8834-90877165f352', v: 1 }, // Black Graphic T-Shirt & Blue Denim Bermuda Shorts
      { id: 'a2620ac1-21d4-4dd7-9e71-440651264fc8', v: 1 }, // Pink Graphic T-Shirt & Light Blue Wide-Leg Jeans
      { id: 'ca9dd0a4-3d76-4c34-b99e-b828c72ec196', v: 1 }, // Cream Floral One-Shoulder Crop Top with Cream Floral Ruffle Maxi Skirt
      { id: '0dcf0678-60d3-472b-a562-282ba48ba1e3', v: 1 }, // Mustard Brown Sleeveless Top and Wide-Leg Pants
      { id: '22911c6b-2ec6-40df-a5c0-e55f889d9e46', v: 1 }, // Brown Black Animal Print Ruffle Midi Dress
      { id: 'f1ee80e7-c96d-4384-b18e-a151cf2252cd', v: 1 }, // Pink Printed Kurta and White Palazzo Pants
      { id: 'eb8e475e-d496-448a-aa61-2c60d231ab27', v: 1 }, // Beige V-Neck Kurta & Beige Wide-Leg Pants
      { id: '1535f2ae-e764-4665-a59e-bc1d2350cfd0', v: 1 }, // White Tie-Front Halter Top and Light Blue Wide-Leg Jeans
      { id: 'd4cf8155-8366-4ea9-8219-eb5def838ad4', v: 1 }, // Pink Camisole Top & White Wide-Leg Jeans
      { id: '363a9781-5489-4f10-892c-75d30139b367', v: 1 }, // Lavender Off-Shoulder Crop Top and Ivory Denim Maxi Skirt
      { id: 'b1c6c7d6-b736-445b-a763-fdcd15787027', v: 1 }, // Light Blue Embroidered Tie-Front Top and White Skort
      { id: '9be34c71-6f9a-4a19-adcd-afefe0af960c', v: 1 }, // Mustard Yellow Printed Kurta and Maroon Palazzo Pants
    ],
  },
}

export function runwayCutouts(gender: Gender, group: string): RunwayCutout[] {
  return RUNWAY_CUTOUTS[gender][group] ?? []
}

/** Where the cut-outs are stored: the Cloudflare R2 bucket, `circularRamp/` folder. */
export const RUNWAY_IMAGE_ORIGIN = 'https://pub-c1be4f1247d5405a8678960f074cc084.r2.dev/circularRamp'

/**
 * Pages load the cut-outs from the site itself (`app/runway/[...path]/route.ts`
 * fetches them from the bucket): same HTTP/2 connection as the page, edge-cached,
 * and cached by browsers for a year. Bump `v` when replacing an image.
 */
export function runwayCutoutSrc(gender: Gender, group: string, cutout: RunwayCutout): string {
  return `/runway/${gender}/${encodeURIComponent(group)}/${cutout.id}.webp?v=${cutout.v}`
}

/**
 * Outfit whose photo is the occasion's card on the Shop-by-Outfit page: the
 * runway's first look, so the card and the runway open on the same model.
 * `null` when the occasion has no curated runway (the card uses its first outfit).
 */
export function occasionCoverOutfitId(gender: Gender, group: string): string | null {
  return runwayCutouts(gender, group)[0]?.id ?? null
}
