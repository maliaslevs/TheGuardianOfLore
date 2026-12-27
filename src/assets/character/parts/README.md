# Body part models for the character creator

Drop .glb (best), .gltf, .fbx or .obj files here and they appear in the
creator's **Body part models** list for every user (named after the file).
Users can also upload their own in the creator's 3D Models tab
(Attach new models to › Body parts).

## How to model a part file

1. In the creator's Body tab, click **Download the reference body (.glb)** and
   import it into Blender. It is every part at 100% in the rest pose: metres,
   Y up (Blender's Z up is converted by the glTF exporter), facing forward
   (+Z in glTF, −Y in Blender), arms hanging straight down with the palms to
   the thighs and the thumbs forward, feet forward.
2. Model each replacement part in place over the reference part.
3. Name each part's object after it. Any of these styles works:
   `upperArm_L`, `UpperArm.L`, `upper_arm_left`, `L_UpperArm`.
   Parts: pelvis, stomach, chest, neck, head, upperArm, lowerArm, hand,
   upperLeg (or thigh), lowerLeg (or shin), foot, each arm and leg part with
   a side (L = the character's left, R = right). A part given for one side
   only is mirrored for the other; a part named without a side is placed on
   the side it is modelled on.
4. Optional: shape keys named `muscle` and `fat` (at 1 = the most) are driven
   by the part's Muscle and Fat sliders. Without them the part just gets a
   little wider.
5. Export as glTF Binary (.glb). One file can hold any number of parts; parts
   it leaves out stay built-in. A file with no recognisable part names is
   used whole as a single part.

Each part is resized from its joint: Length along the bone, Width side to
side, Depth front to back (a foot's Depth is its height). Keep each part's
top (its joint end) where the reference part's top is, so lengthening the
part pushes the parts below it along.

The creator's Pose tab turns parts about these same joints, so parts that
overlap a little at the joints (rounded ends) look best when posed. A hand from
a part file moves as one piece; its fingers don't bend.

A whole body with bones inside (a "rig") is something else: upload it in the
creator's 3D Models tab as a Full body, and it takes every pose itself.
