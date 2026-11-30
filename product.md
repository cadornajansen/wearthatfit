# Moodwear

**Wear your mood.**

Moodwear is a fashion creativity and social styling platform for the web. It serves Gen Z, fashion enthusiasts, streetwear communities, outfit creators, and people who enjoy sharing their outfit of the day (OOTD). This document defines the intended product and its scope.

## Vision and problem

People save outfit inspiration across social platforms. When they stand in front of their own wardrobe, they still have to work out what drew them to a look and how to recreate that feeling with the clothes they own. Traditional digital closets help people catalog items but offer little space to experiment or share a personal take.

Moodwear is a fashion playground where people discover ideas, compose outfits, visualize them on themselves, and remix each other's work using their real wardrobes. The person wearing the outfit makes the styling decisions. AI helps isolate garments and preview ideas while leaving room to correct, reinterpret, or discard its output.

Four references inform the concept. Pinterest illustrates visual discovery, Figma the freedom to compose on a canvas, Spotify the pleasure of sharing personal taste, and GitHub the ability to trace a remix to its creator. These references guide product behavior. Moodwear's interface has its own design direction.

## The creative experience

| Area | What a person can do |
| --- | --- |
| **Wardrobe** | Upload a photograph of one piece or an existing OOTD. For an OOTD, detect and extract the individual garments. Review the pieces, correct extraction details and categories, and keep each garment available for future outfits. |
| **Studio** | Bring pieces from the wardrobe into a visual workspace. Mix, match, reposition, and layer them, then save a composition as an outfit. One garment can appear in many saved outfits. |
| **Fit Check** | Use a personal photograph and the selected garments as references for an AI-generated styling preview. A useful preview keeps the person's identity recognizable, preserves garment details, and looks realistic. Physical size, comfort, and fit still need to be assessed in person. |
| **Moods** | Create, publish, discover, and apply reusable personal style templates. A Mood carries outfit references, color palettes, preferred silhouettes, styling characteristics, clothing combinations, and aesthetic preferences. Its value is whether someone can express the same idea with different clothes. |
| **Remix** | Discover another creator's outfit or Mood, reinterpret it with pieces from your own wardrobe, and customize and publish your variation. Keep the original creator credited and retain the link to the work each remix came from, including across successive remixes. |

Moods are the signature feature. For example, a creator might pair a boxy top with narrow trousers, repeat one accent color, and keep the shoes simple. Someone applying that Mood can substitute a cropped jacket and straight jeans from their wardrobe while preserving the proportions and color relationship that made the reference appealing.

## Paths through the product

- **Start with inspiration.** Discover a creator's look → apply its Mood to your wardrobe → compose an outfit in Studio → visualize it with Fit Check → save it privately or share it with credit → give someone else a starting point for a remix.
- **Start with your clothes.** Upload a garment or OOTD → review the wardrobe pieces → open Studio with your own idea → compose and save an outfit. Try a Fit Check, turn the idea into a Mood, or share it when you choose.

Personal photographs and generated previews are private by default. Saving a composition and choosing to publish it are separate actions.

## MVP scope

Build toward one complete creative journey in small, usable increments. The MVP priorities are a reusable digital wardrobe, garment extraction from OOTDs with manual correction, a composition studio that saves outfits, AI fit checks, and basic Mood creation, publication, discovery, application, and attributed remixing. A practical end-to-end check is whether a second person can take a published Mood, make an outfit with their own clothes, and share their variation with the original creator visible.

## Differentiation to validate

The **Personal Style Graph** is a strategic hypothesis. Its relationships connect individual wardrobes, personal styling preferences, outfit combinations, creator-generated Moods, remix relationships, and feedback about what people actually wear. An outfit connects garments to a composition. A remix connects that composition to another creator's taste. A wearer reporting that they wore the outfit gives a different signal from saving a preview.

Wardrobes, garment extraction, and image generation are increasingly available to competitors. The proposed advantage would come from the accumulated relationships making styling more personal and each creator's work more useful to others. Look for repeat use of saved pieces and Moods, remixes across different wardrobes, and people returning to record or recreate outfits they wore. Those behaviors would help test whether personalization, accumulated value, and creator-driven network effects emerge. The graph is a product hypothesis and carries no database requirement.

## Monetization hypothesis

Begin with a freemium hypothesis. Keep core wardrobe and outfit creation free. Paid AI visualization credits or premium creative capabilities could fund the experience. Prices, credit allowances, and subscription terms remain open. Validate willingness to pay through actual purchases and repeat use, and compare revenue with the inference cost of delivering a usable preview, including retries. The initial commercial objective is evidence of demand at sustainable unit economics.

## Outside the product scope

An e-commerce marketplace, clothing resale, a generic AI chatbot, professional fashion design tools, traditional inventory management, and a comprehensive social media replacement are outside Moodwear's scope. Expanding into any of these areas requires explicit product-owner approval.
