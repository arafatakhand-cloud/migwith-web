@file:OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)

package com.migwith.app

import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.foundation.interaction.collectIsDraggedAsState
import coil.compose.AsyncImage
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.foundation.border
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.animation.animateColor
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.size
import android.graphics.Bitmap
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.foundation.background
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.snapshotFlow
import androidx.compose.foundation.gestures.awaitHorizontalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.horizontalDrag
import androidx.compose.ui.input.pointer.positionChange
import androidx.compose.ui.input.pointer.positionChangeIgnoreConsumed
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.TextButton
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.State
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.text.drawText
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.foundation.Canvas
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.SpanStyle
import androidx.compose.foundation.text.InlineTextContent
import androidx.compose.ui.text.Placeholder
import androidx.compose.ui.text.PlaceholderVerticalAlign
import androidx.compose.foundation.text.appendInlineContent
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.em
import androidx.compose.foundation.Image
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.platform.LocalClipboardManager
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import androidx.compose.ui.platform.LocalContext
import com.google.android.gms.tasks.Task
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlin.coroutines.resume
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.roundToInt
import java.util.UUID
import androidx.compose.foundation.layout.offset
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.spring
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import android.content.Context
import android.widget.Toast

// Room page (FullRoomPage, incl. Luxury Bot + LowCard games) — moved out of
// MainActivity.kt because that file grew past the JVM's size limit for one class.

// 👢🎁 One-line fit for kick / ban / bump and gift lines: the size each line
// ended up with, so it is worked out once and never jumps again.
private val OneLineFitCache = mutableMapOf<String, Float>()
// 🎁 The chat width a gift line's size was worked out for (it is worked out
// again when the width is different, e.g. a first layout before the real width).
private val OneLineFitWidthCache = mutableMapOf<String, Int>()

// The biggest size (down to 4 sp smaller, in 0.5 sp steps) at which the line
// fits on ONE line, measured off-screen; null when even the smallest is still
// more than one line (a long Gift Shower), so it keeps its normal size.
@OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)
private fun oneLineFitSp(
    measurer: androidx.compose.ui.text.TextMeasurer,
    layout: androidx.compose.ui.text.TextLayoutResult,
    base: Float,
    isGift: Boolean
): Float? {
    val input = layout.layoutInput
    var size = base - 0.5f
    while (size >= base - 4f) {
        val shown = if (isGift) size + 1f else size
        val result = measurer.measure(
            text = input.text,
            style = input.style.copy(fontSize = shown.sp, lineHeight = (size + 5f).sp),
            placeholders = input.placeholders,
            constraints = input.constraints,
            softWrap = input.softWrap
        )
        if (result.lineCount <= 1) return size
        size -= 0.5f
    }
    return null
}

// 🎁 A single gift line fills the whole chat width on ONE line: the biggest size
// (up to 3 sp above the chat text) that still fits on one line.
private fun giftFillSp(
    measurer: androidx.compose.ui.text.TextMeasurer,
    layout: androidx.compose.ui.text.TextLayoutResult,
    base: Float
): Float? {
    val input = layout.layoutInput
    var size = base + 2f   // shown at size + 1 → at most 3 sp above the chat text
    while (size >= base - 4f) {
        val result = measurer.measure(
            text = input.text,
            style = input.style.copy(fontSize = (size + 1f).sp, lineHeight = (size + 5f).sp),
            placeholders = input.placeholders,
            constraints = input.constraints,
            softWrap = input.softWrap
        )
        if (result.lineCount <= 1) return size
        size -= 0.5f
    }
    return null
}

// 👢 A kicked person can't come back into the room for this long (same on the web;
// the Firestore rules enforce it with room_moderation/{room}/users/{name}.kickedAt).
private const val KICK_MINUTES = 30

// Same translating Text wrapper as MainActivity.kt (runs Strings through tr()).
@Composable
private fun Text(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = Color.Unspecified,
    fontSize: androidx.compose.ui.unit.TextUnit = androidx.compose.ui.unit.TextUnit.Unspecified,
    fontStyle: FontStyle? = null,
    fontWeight: FontWeight? = null,
    fontFamily: FontFamily? = null,
    letterSpacing: androidx.compose.ui.unit.TextUnit = androidx.compose.ui.unit.TextUnit.Unspecified,
    textDecoration: androidx.compose.ui.text.style.TextDecoration? = null,
    textAlign: TextAlign? = null,
    lineHeight: androidx.compose.ui.unit.TextUnit = androidx.compose.ui.unit.TextUnit.Unspecified,
    overflow: TextOverflow = TextOverflow.Clip,
    softWrap: Boolean = true,
    maxLines: Int = Int.MAX_VALUE,
    minLines: Int = 1,
    onTextLayout: ((androidx.compose.ui.text.TextLayoutResult) -> Unit)? = null,
    style: TextStyle = androidx.compose.material3.LocalTextStyle.current
) {
    androidx.compose.material3.Text(
        text = mwTr(text),
        modifier = modifier,
        color = color,
        fontSize = fontSize,
        fontStyle = fontStyle,
        fontWeight = fontWeight,
        fontFamily = fontFamily,
        letterSpacing = letterSpacing,
        textDecoration = textDecoration,
        textAlign = textAlign,
        lineHeight = lineHeight,
        overflow = overflow,
        softWrap = softWrap,
        maxLines = maxLines,
        minLines = minLines,
        onTextLayout = onTextLayout,
        style = style
    )
}

@Composable
private fun Text(
    text: androidx.compose.ui.text.AnnotatedString,
    modifier: Modifier = Modifier,
    color: Color = Color.Unspecified,
    fontSize: androidx.compose.ui.unit.TextUnit = androidx.compose.ui.unit.TextUnit.Unspecified,
    fontStyle: FontStyle? = null,
    fontWeight: FontWeight? = null,
    fontFamily: FontFamily? = null,
    letterSpacing: androidx.compose.ui.unit.TextUnit = androidx.compose.ui.unit.TextUnit.Unspecified,
    textDecoration: androidx.compose.ui.text.style.TextDecoration? = null,
    textAlign: TextAlign? = null,
    lineHeight: androidx.compose.ui.unit.TextUnit = androidx.compose.ui.unit.TextUnit.Unspecified,
    overflow: TextOverflow = TextOverflow.Clip,
    softWrap: Boolean = true,
    maxLines: Int = Int.MAX_VALUE,
    minLines: Int = 1,
    inlineContent: Map<String, InlineTextContent> = mapOf(),
    onTextLayout: (androidx.compose.ui.text.TextLayoutResult) -> Unit = {},
    style: TextStyle = androidx.compose.material3.LocalTextStyle.current
) {
    androidx.compose.material3.Text(
        text = text,
        modifier = modifier,
        color = color,
        fontSize = fontSize,
        fontStyle = fontStyle,
        fontWeight = fontWeight,
        fontFamily = fontFamily,
        letterSpacing = letterSpacing,
        textDecoration = textDecoration,
        textAlign = textAlign,
        lineHeight = lineHeight,
        overflow = overflow,
        softWrap = softWrap,
        maxLines = maxLines,
        minLines = minLines,
        inlineContent = inlineContent,
        onTextLayout = onTextLayout,
        style = style
    )
}


@OptIn(ExperimentalFoundationApi::class, androidx.compose.foundation.layout.ExperimentalLayoutApi::class)
@Composable
internal fun FullRoomPage(
    roomName: String,
    username: String,
    session: RoomSession,
    openRoomTabs: List<String>,
    onTabSelected: (String) -> Unit,
    onBack: () -> Unit,
    onLeaveRoom: () -> Unit,
    // ONE PLACE PER ROOM: this room was opened with the same ID on another
    // phone / the web → close the tab here WITHOUT deleting the presence doc
    // (it belongs to the new place now) and without a "has left" (the new
    // place already posted it).
    onClosedElsewhere: () -> Unit = onBack,
    // "You are not in this room" → Rooms ›: close this tab and open the room list
    onOpenRoomList: () -> Unit = onClosedElsewhere
) {
    // 🧯 never build a room page without a room name (its game / presence lookups
    // would ask Firestore for "room_game/" and close the app) — go back instead
    if (roomName.isBlank()) {
        LaunchedEffect(Unit) { onBack() }
        return
    }
    var showRoomSettings by session::showRoomSettings
    var showCommandList by remember { mutableStateOf(false) }
    var message by session::message
    var showClassicEmotePicker by remember { mutableStateOf(false) }
    // Keyboard and the emote picker never show together: opening one closes the other.
    val emoteKeyboard = LocalSoftwareKeyboardController.current
    val emoteFocusRequester = remember { FocusRequester() }
    val emoteFocusManager = androidx.compose.ui.platform.LocalFocusManager.current
    // FIX (🙂 tapped → keyboard closed but the emote picker never showed): on
    // some phones WindowInsets.isImeVisible stays TRUE after the keyboard has
    // gone, so the picker (shown only while the keyboard is "closed") never
    // appeared. The keyboard's REAL height is used instead: > 0 = open.
    val emoteImeBottom = WindowInsets.ime.getBottom(androidx.compose.ui.platform.LocalDensity.current)
    val emoteImeVisible = emoteImeBottom > 0
    LaunchedEffect(emoteImeVisible) {
        // Keyboard opened (e.g. the message field was tapped) -> close the picker.
        if (emoteImeVisible) showClassicEmotePicker = false
    }
    // ⌨️ swiped here while typing → the cursor comes to this room's box (RoomFront)
    RoomFrontFocusWatch(roomName)
    // Back closes the picker first instead of leaving the room.
    BackHandler(enabled = showClassicEmotePicker) { showClassicEmotePicker = false }
    val chatListState = session.chatListState
    // (The old "scroll by the height the chat lost" fix is gone: the list is
    // now bottom-anchored — see THE WALL in the LazyColumn.)
    var roomEntryAt by session::roomEntryAt
    var roomEntryServerTimestamp by session::roomEntryServerTimestamp
    var hasAnnouncedEntry by session::hasAnnouncedEntry
    var chatMessages by session::chatMessages
    var chatMessageTimes by session::chatMessageTimes
    var chatMessageColors by session::chatMessageColors
    var chatMessageTypes by session::chatMessageTypes
    var chatMessageImageUrls by session::chatMessageImageUrls
    var chatMessageAudioUrls by session::chatMessageAudioUrls
    var chatMessageGiftNames by session::chatMessageGiftNames
    var chatMessageIds by session::chatMessageIds
    var chatMessageReactions by session::chatMessageReactions
    var isMuted by session::isMuted
    var isBanned by session::isBanned
    var isRoomSilenced by session::isRoomSilenced
    var isRoomLocked by session::isRoomLocked
    var roomAnnouncement by session::roomAnnouncement
    // 📢 the announcement as it was when I came in (like the reference app): pinned under
    // "Currently in this room" for this visit; a change while I'm here only shows as a pink
    // line in the chat.
    var pinnedAnnouncement by remember(roomName) { mutableStateOf<String?>(null) }
    // ✨ message id → when it was written (server time), so an entry effect only
    // plays for a "has entered" that really just happened (see EntryEffectHost).
    val chatCreatedMs = remember(roomName) { HashMap<String, Long>() }
    // ✍️ the words sent with a photo (message id → caption), see sendImageMessage
    val chatCaptions = remember(roomName) { HashMap<String, String>() }
    // 🎬 message id → its video link (type "video", RoomVideo.kt)
    val chatVideoUrls = remember(roomName) { HashMap<String, String>() }
    // 🔊 SoundMig: room line id → the sound file (the green card; played once when new)
    val chatSoundUrls = remember(roomName) { HashMap<String, String>() }
    // Who set the current announcement (shown only to the person who turns it off).
    var roomAnnouncementBy by remember(roomName) { mutableStateOf("") }
    var showBanDialog by session::showBanDialog
    var showKickDialog by session::showKickDialog
    var removedFromRoom by session::removedFromRoom
    var autoLeftRoom by session::autoLeftRoom
    var showNotInRoomDialog by session::showNotInRoomDialog
    var kickMinutesLeft by session::kickMinutesLeft
    var wasBumped by session::wasBumped
    var showRoomEditDialog by session::showRoomEditDialog
    var showRoomInfoDialog by session::showRoomInfoDialog
    var voucherWinAmount by session::voucherWinAmount
    var voucherPickError by session::voucherPickError
    var showParticipantsPage by session::showParticipantsPage
    var viewingParticipant by session::viewingParticipant
    var adminAction by session::adminAction
    var roomDescription by session::roomDescription
    var roomPrivacy by session::roomPrivacy
    var roomMaxUsers by session::roomMaxUsers
    var roomOwnerName by session::roomOwnerName
    var roomCapacityEnforced by session::roomCapacityEnforced
    // capacity as loaded from the room document, to tell whether Save changed it
    var loadedMaxUsers by remember(roomName) { mutableLongStateOf(-1L) }

    // ---- Private (user-made) room settings, stored on rooms/{room} ----
    var roomIsUserRoom by remember(roomName) { mutableStateOf(false) }
    var roomOwnerUid by remember(roomName) { mutableStateOf("") }
    var roomLockLevel by remember(roomName) { mutableIntStateOf(0) }       // 0 = anyone may enter
    var roomPublicKick by remember(roomName) { mutableStateOf(false) }      // everyone may kick
    var roomAllowMedia by remember(roomName) { mutableStateOf(true) }       // image / audio share
    // 🔐 the Share Permissions table: { ROLE_KEY: { picture, voice, video } }
    var shareTable by remember { mutableStateOf<Map<String, Map<String, Any?>>?>(null) }
    DisposableEffect(Unit) {
        val reg = FirebaseFirestore.getInstance().collection("app_settings").document("media_sharing_permissions")
            .addSnapshotListener { doc, _ ->
                @Suppress("UNCHECKED_CAST")
                shareTable = (doc?.data as? Map<String, Map<String, Any?>>) ?: emptyMap()
            }
        onDispose { reg.remove() }
    }
    var roomAllowVideo by remember(roomName) { mutableStateOf(true) }       // video share
    var roomModerators by remember(roomName) { mutableStateOf<List<String>>(emptyList()) } // lowercase names
    var roomSuperMods by remember(roomName) { mutableStateOf<List<String>>(emptyList()) }   // lowercase names
    var roomDocLoaded by remember(roomName) { mutableStateOf(false) }
    var showPrivateRoomInfo by remember(roomName) { mutableStateOf(false) }
    var showPrivateKickPicker by remember(roomName) { mutableStateOf(false) }
    var activeKickVotes by remember(roomName) { mutableStateOf<List<KickVoteUi>>(emptyList()) }
    var kickVoteNow by remember { mutableLongStateOf(System.currentTimeMillis()) }
    var roomUserLastSeen by session::roomUserLastSeen
    var previousRoomUsers by session::previousRoomUsers
    var previousRoomVisitIds by session::previousRoomVisitIds
    var previousRoomUserLevelBadge by session::previousRoomUserLevelBadge
    var previousRoomUserShopBadges by session::previousRoomUserShopBadges

    val auth = remember { FirebaseAuth.getInstance() }
    val db = remember { FirebaseFirestore.getInstance() }
    val currentUid = auth.currentUser?.uid
    var viewingImageUrl by remember { mutableStateOf<String?>(null) }
    var replyingToMessage by remember { mutableStateOf<Pair<String, String>?>(null) }
    var reactionPickerForIndex by remember { mutableStateOf<Int?>(null) }
    // WhatsApp-style reply: tapping a quote jumps to the original message and
    // flashes it for a moment.
    var highlightedMsgIndex by remember { mutableStateOf<Int?>(null) }
    val replyJumpScope = rememberCoroutineScope()
    // Result of the room menu's "Check Balance" (null = dialog closed).
    var balanceDialogText by remember { mutableStateOf<String?>(null) }
    // Short form of the balance (e.g. "10.5M coins") shown under the amount.
    var balanceDialogSub by remember { mutableStateOf("") }
    // 💰 Neon Ring card: the balance (null = still loading), level and XP
    var balanceDialogValue by remember { mutableStateOf<Long?>(null) }
    var balanceDialogLevel by remember { mutableStateOf(1) }
    var balanceDialogXp by remember { mutableStateOf(0L) }
    // "You won / no win" card shown when a round ends: (round, won, bet).
    var roundResultPopup by remember { mutableStateOf<Triple<Int, Long, Long>?>(null) }

    // Own level + badge icon, kept live so the "has entered" message and the
    // room_presence doc (read by other users to build their own "has left"
    // notice for this user) always reflect the current level/badge.
    var myLevelForPresence by remember { mutableLongStateOf(1L) }
    // 💭 /feel state, kept in ONE remembered holder (FullRoomPage is close to the JVM's
    // 64 KB-per-method limit — every extra remember{} here makes it bigger)
    val feelUi = remember { RoomFeelUi() }
    var lastFeelAtMs by feelUi::lastFeelAtMs        // one /feel every 10 seconds
    var showFeelGallery by feelUi::showGallery      // the FeelMig over the room
    var feelSelfPick by feelUi::selfPick            // "/feel" → "Just me" was tapped
    var feelChoices by feelUi::choices              // the feelings for the /feel list
    var myBadgeIconForPresence by remember { mutableStateOf("") }
    var myShopBadgesForPresence by remember { mutableStateOf(listOf<String>()) }
    // Own coin balance, kept live (-1 = not known yet). Lets a Gift Shower check
    // instantly how many people the sender can afford.
    var myCoinBalance by remember { mutableLongStateOf(-1L) }
    // True once this user's own profile (level + Color Shop badges) has arrived, so
    // "has entered" is never written with the placeholder level 1 / no badges.
    var myProfileLoadedForPresence by remember { mutableStateOf(false) }
    // 🏪 A Merchant whose role field says something else (Country
    // Representative, "user" …) is still a Merchant while their Merchant
    // Program record (mentor_merchants, 30 days) runs — like the Members page
    // and the server's isMerchantAccount. Their 🛒 then shows in "has entered /
    // has left" too. null = not checked yet ("has entered" waits for it).
    var myRunningMerchant by remember { mutableStateOf<Boolean?>(null) }
    LaunchedEffect(username) {
        myRunningMerchant = if (username.isBlank()) false else try {
            val names = listOf(username, username.lowercase(Locale.getDefault())).distinct()
            val snap = db.collection("mentor_merchants").whereIn("merchantUsername", names).get().awaitTask()
            val now = System.currentTimeMillis()
            snap.documents.any { (it.getTimestamp("expiresAt")?.toDate()?.time ?: 0L) > now }
        } catch (_: Exception) {
            false
        }
        if (myRunningMerchant == true) myShopBadgesForPresence = withMerchantBadge(myShopBadgesForPresence)
    }
    DisposableEffect(currentUid) {
        if (currentUid == null) return@DisposableEffect onDispose { }
        val reg = db.collection("users").document(currentUid)
            .addSnapshotListener { snap, _ ->
                // A failed listener (null snapshot) must not reset level/badges.
                if (snap == null) return@addSnapshotListener
                val rawBalance = snap.get("balance")
                if (rawBalance is Number) myCoinBalance = rawBalance.toLong()
                myLevelForPresence = snap?.getLong("level")
                    ?: levelFromXp(snap?.getLong("xp") ?: 0L).toLong()
                myBadgeIconForPresence = snap?.getString("levelBadgeIcon").orEmpty()
                @Suppress("UNCHECKED_CAST")
                val badgesNow = roleBadgesForDoc(snap) +
                    activeShopBadges(snap?.get("ownedColors") as? Map<String, Map<String, Any?>>)
                myShopBadgesForPresence = if (myRunningMerchant == true) withMerchantBadge(badgesNow) else badgesNow
                myProfileLoadedForPresence = true
            }
        onDispose { reg.remove() }
    }

    // Whole gift catalog (name -> icon), fetched once and cached locally so
    // sendNamedGift below can show the REAL icon (e.g. 🌹 for "Rose")
    // instantly in the optimistic gift message, instead of a generic 🎁 —
    // without adding a per-send network round-trip back into the "instant"
    // gift flow. Refreshed once per room visit; a gift added to the catalog
    // after that won't show its icon until the next time this room is opened.
    var giftIconCache by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    // name (lowercase) -> price in coins, used to show the total before a Gift Shower.
    var giftPriceCache by remember { mutableStateOf<Map<String, Long>>(emptyMap()) }
    val giftShowerScope = rememberCoroutineScope()
    // Gift Showers go out at least 2 s apart: one sent sooner waits its turn.
    val giftShowerGate = remember { Mutex() }
    val lastGiftShowerAt = remember { longArrayOf(0L) }
    // Gift Shower failure report (who did not get the gift, and why); null = closed.
    var showerReport by remember { mutableStateOf<String?>(null) }
    // /whois popup (whoisUser Cloud Function result)
    var whoisInfo by remember { mutableStateOf<Map<*, *>?>(null) }
    // /checktag [username] popup: (username, isTagged)
    var tagCheckResult by remember { mutableStateOf<Pair<String, Boolean>?>(null) }
    // Round photos for the "/gift" recipient list (username -> photo url, "" = none).
    var giftListPhotos by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    // Same idea, but name -> migwith's uploaded custom picture (if any) for
    // that gift — used to swap the plain icon for the real picture in the
    // "gives a Rose 🌹 to ..." announcement below, the same way badge/level
    // images already replace their emoji.
    var giftImageCache by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    LaunchedEffect(Unit) {
        runCatching {
            val snap = appDb.collection("gift_catalog").get().awaitTask()
            giftIconCache = snap.documents.mapNotNull { doc ->
                val name = doc.getString("name")?.trim()?.lowercase(Locale.getDefault())
                val icon = doc.getString("icon")?.trim()
                if (name.isNullOrBlank() || icon.isNullOrBlank()) null else name to icon
            }.toMap()
            giftImageCache = snap.documents.mapNotNull { doc ->
                val name = doc.getString("name")?.trim()?.lowercase(Locale.getDefault())
                val image = doc.getString("imageUrl")?.trim()
                if (name.isNullOrBlank() || image.isNullOrBlank()) null else name to image
            }.toMap()
            giftPriceCache = snap.documents.mapNotNull { doc ->
                val name = doc.getString("name")?.trim()?.lowercase(Locale.getDefault())
                if (name.isNullOrBlank()) null else name to safeGiftLong(doc, "price_coins", 0L)
            }.toMap()
        }
        // 💭 a /feel line carries giftName "feel:<id>": its emoji → miGlife's uploaded picture, like a gift
        runCatching {
            val feels = FeelCatalog.load()
            giftIconCache = giftIconCache + feels.associate { "feel:${it.id}" to it.emoji }
            giftImageCache = giftImageCache + feels.filter { it.imageUrl.isNotBlank() }.associate { "feel:${it.id}" to it.imageUrl }
        }
    }

    // Result of the "did this uid already have a room_presence doc here?"
    // check (see the merged presence effect below) — null while unresolved,
    // then true/false once known. The entry-announcement effect waits for
    // this instead of racing its own check against the presence write.
    var roomPresenceExistedBeforeThisSession by remember(roomName, currentUid) { mutableStateOf<Boolean?>(null) }

    // "Login as Invisible" (set at login — see LoginPage/users/{uid}.isInvisible)
    // — skips writing a room_presence doc at all, so this is invisible to
    // literally everyone, no exception. Separately, the Presence Status page's
    // "INVISIBLE" option (users/{uid}.presenceStatus) is milder: a presence
    // doc IS written (see presenceData below, which now carries
    // presenceStatus), so Staff/Admin/the Founder can still see this
    // person in the room — only ordinary viewers' own presence list leaves
    // them out (see the row-processing loop above), and the has-entered/
    // has-left announcement is suppressed for everyone regardless of role.
    // A live listener (not a one-time read) so toggling either setting from
    // the Presence Status page while already sitting in a room takes effect
    // immediately, without needing to leave and re-enter.
    // RAW settings as saved on the account. Whether they are really used in THIS
    // room is decided further down (isInvisibleInRoom / myPresenceStatusInRoom),
    // once this person's role and the room's owner / Super Mods are known.
    var rawInvisibleInRoom by remember(currentUid) { mutableStateOf(FounderSwitchState.active || ReviewMode.active) }
    var rawPresenceStatusInRoom by remember(currentUid) { mutableStateOf("ONLINE") }
    // True once the two settings above have really been read. Until then they
    // are only defaults ("visible", "ONLINE"), and entering the room must wait:
    // an INVISIBLE user used to be announced "has entered" when the room's
    // profile listener happened to answer before this one.
    var myPresenceSettingsLoaded by remember(currentUid) { mutableStateOf(false) }
    DisposableEffect(currentUid) {
        if (currentUid == null) return@DisposableEffect onDispose { }
        val reg = appDb.collection("users").document(currentUid)
            .addSnapshotListener { snap, _ ->
                if (snap == null) return@addSnapshotListener
                rawInvisibleInRoom = (snap.getBoolean("isInvisible") ?: false) || FounderSwitchState.active || ReviewMode.active
                rawPresenceStatusInRoom = (snap.getString("presenceStatus") ?: "ONLINE")
                    .trim().uppercase(Locale.getDefault())
                myPresenceSettingsLoaded = true
            }
        onDispose { reg.remove() }
    }

    // Which reaction chip the user tapped to see the list behind it. This is
    // local UI state only — nothing is written to Firestore, so opening the
    // list is invisible to everyone else in the room.
    var reactionViewerEmoji by remember { mutableStateOf<String?>(null) }
    var reactionViewerUids by remember { mutableStateOf<List<String>>(emptyList()) }
    var reactionViewerNames by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    // 👥 where the tapped reaction is on screen (the B3 pop-up opens right above it)
    var reactionViewerAnchor by remember { mutableStateOf<androidx.compose.ui.geometry.Rect?>(null) }

    // Resolves the reacting uids to usernames when the list opens. Reactions
    // store uids only, so without this the list would be a column of opaque
    // Firebase ids. Failures fall back to a shortened uid rather than an
    // empty row.
    // PERFORMANCE FIX: this used to resolve one uid at a time, sequentially
    // awaiting each lookup before starting the next — a message with many
    // reactions took noticeably longer to open its viewer list. All pending
    // uids are now resolved concurrently instead.
    LaunchedEffect(reactionViewerUids) {
        val pending = reactionViewerUids.filter { !reactionViewerNames.containsKey(it) }
        if (pending.isEmpty()) return@LaunchedEffect
        val resolved = reactionViewerNames.toMutableMap()
        coroutineScope {
            pending.map { uid ->
                async {
                    val name = runCatching {
                        appDb.collection("profiles").document(uid).get().awaitTask()
                            .getString("username")
                            ?.trim()
                            ?.ifBlank { null }
                    }.getOrNull()
                    uid to (name ?: "User ${uid.take(6)}")
                }
            }.awaitAll()
        }.forEach { (uid, name) -> resolved[uid] = name }
        reactionViewerNames = resolved
    }

    // One reaction per person per message. Picking a new emoji moves the
    // reaction rather than adding a second one, and picking the emoji already
    // reacted with clears it. Both sides of the move go in a single update so
    // the message never briefly shows the same person under two emoji.
    fun setReaction(
        messageId: String,
        emoji: String,
        existingReactions: Map<String, List<String>>
    ) {
        val uid = currentUid ?: return
        if (messageId.isBlank()) return
        val messageRef = appDb.collection("room_messages")
            .document(roomName)
            .collection("messages")
            .document(messageId)

        val previousEmoji = existingReactions.entries
            .firstOrNull { it.value.contains(uid) }
            ?.key

        if (previousEmoji == emoji) {
            messageRef.update("reactions.$emoji", FieldValue.arrayRemove(uid))
            return
        }

        val updates = mutableMapOf<String, Any>(
            "reactions.$emoji" to FieldValue.arrayUnion(uid)
        )
        if (previousEmoji != null) {
            updates["reactions.$previousEmoji"] = FieldValue.arrayRemove(uid)
        }

        messageRef.update(updates)
            .addOnFailureListener {
                // The reactions map may not exist yet on this document — set()
                // with merge creates it, after which update() works normally.
                messageRef.set(
                    mapOf("reactions" to mapOf(emoji to listOf(uid))),
                    com.google.firebase.firestore.SetOptions.merge()
                )
            }
    }
    val clipboardManager = LocalClipboardManager.current
    var blockedUsernames by remember { mutableStateOf<List<String>>(emptyList()) }
    // 🚫 a block works both ways: the people who blocked ME are hidden too
    val roomBlocks = rememberBlockSets()

    DisposableEffect(currentUid) {
        val uid = currentUid
        if (uid == null) {
            onDispose {}
        } else {
            // 🔒 the block list is private: user_blocks/{uid}
            val registration = maBlocksRef(uid)
                .addSnapshotListener { doc, _ ->
                    blockedUsernames = (doc?.get("names") as? List<*>)
                        ?.filterIsInstance<String>()
                        ?: emptyList()
                }
            onDispose { registration.remove() }
        }
    }

    // Shared by both the /block /unblock commands and the profile page's
    // Block button. Any signed-in user can block/unblock anyone — this is
    // a personal filter, not a moderation action, so it needs no room role.
    fun setBlocked(targetUsername: String, blocked: Boolean, onDone: (Boolean) -> Unit = {}) {
        val uid = currentUid
        if (uid == null) {
            onDone(false)
            return
        }
        val userRef = maBlocksRef(uid)
        userRef.get().addOnSuccessListener { doc ->
            val current = (doc.get("names") as? List<*>)
                ?.filterIsInstance<String>()
                ?: emptyList()
            val alreadyBlocked = current.any { it.equals(targetUsername, ignoreCase = true) }
            if (blocked == alreadyBlocked) {
                onDone(true)
                return@addOnSuccessListener
            }
            val updated = if (blocked) {
                (current + targetUsername).distinct()
            } else {
                current.filterNot { it.equals(targetUsername, ignoreCase = true) }
            }
            maSaveBlockedNames(uid, updated)
                .addOnSuccessListener { onDone(true) }
                .addOnFailureListener { onDone(false) }
        }.addOnFailureListener {
            onDone(false)
        }
    }

    // Context used by chat/media error Toasts. Keep it in the
    // surrounding @Composable scope so normal helper functions can use it.
    val roomMediaContext = androidx.compose.ui.platform.LocalContext.current
    remember { ChatBotPrefs.load(roomMediaContext); GiftShowerPrefs.load(roomMediaContext); 0 }
    // Remembers, per room, this visit's visitId and the time it began, so a room
    // rebuilt after Android killed the app can still show what was missed.
    val roomResumePrefs = remember {
        roomMediaContext.applicationContext.getSharedPreferences("migwith_room_resume", android.content.Context.MODE_PRIVATE)
    }
    // This phone's own id on room_presence ("deviceId"), like the web's.
    val myRoomDeviceId = remember { roomDeviceId(roomMediaContext) }
    // Set when the same ID entered this room from another phone / the web.
    var roomClosedElsewhere by remember(roomName, currentUid) { mutableStateOf(false) }
    // 🔗 a link tapped in the room chat (normal link → "leaving miglife" check,
    // YouTube → plays here in a popup). See RoomLinks.kt.
    var roomPendingLink by remember(roomName) { mutableStateOf<String?>(null) }
    RoomLinkDialog(roomPendingLink) { roomPendingLink = null }

    LaunchedEffect(roomEntryServerTimestamp) {
        val boundary = roomEntryServerTimestamp ?: return@LaunchedEffect
        if (currentUid == null) return@LaunchedEffect
        roomResumePrefs.edit()
            .putLong("entry_${currentUid}_$roomName", boundary.toDate().time)
            .apply()
    }

    // Writes the Luxury Bot "Result"/"Game over" messages using a
    // DETERMINISTIC Firestore document id instead of a fresh auto-id — these
    // can now legitimately be posted from more than one place (the normal
    // controller's own device, the multi-device rescue watcher, and the
    // server-side autoSettleLuxuryRound Cloud Task, which can itself be
    // redelivered more than once), and matching ids means a second attempt
    // just overwrites the same Firestore document instead of creating a
    // second one.
    //
    // IMPORTANT: this does NOT also append to chatMessages locally the way
    // appendChatMessage does. chatMessages gets fully REBUILT from Firestore
    // on every room-message listener tick elsewhere in this file (not
    // incrementally appended to) — so a local-only addition here would just
    // get silently discarded the next time that listener fires anyway, and
    // in the meantime having BOTH a local copy and (once the listener
    // catches up) a Firestore-derived copy of the same text is what "Result
    // appears, then scrolls and a second one appears" actually was. Relying
    // on the listener alone means there is only ever one source for this
    // message, so it can only ever appear once.
    fun appendLuxuryRoundMessage(text: String, docId: String, messageType: String = "chat") {
        val now = System.currentTimeMillis()
        appDb.collection("room_messages")
            .document(roomName)
            .collection("messages")
            .document(docId)
            .set(
                mapOf(
                    "text" to text,
                    "sender" to username,
                    "senderUid" to (currentUid ?: ""),
                    "type" to messageType,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "clientCreatedAt" to now
                )
            )
            .addOnFailureListener { error ->
                android.util.Log.e("MIG_CHAT", "Luxury round message send failed: ${error.message}", error)
            }
    }


    // 👑 Hidden founder (miglife secret → Founders): looks like a normal user
    // (blue name, "User" on the profile) but has every admin / staff power in
    // rooms — kick, ban, mute, silence, lock, announcement, /cc … Their name is
    // never written into a moderation line; it says "administrator" instead
    // (miglife too: "kicked by administrator", not "by miGlife").
    val isHiddenFounder = MyFounderPerms.isHiddenFounder && !isMainFounderName(username)
    val modName = if (isHiddenFounder || isMainFounderName(username)) "administrator" else username

    // 🛡 mig33-style moderation lines (miglife): "mental[23] has been banned by life[51]",
    // shown as "RoomName : …" (room name in the room's orange, bold; the rest dark). "administrator" has no level.
    val lookedUpLevels = remember { mutableMapOf<String, Long>() }
    fun modTag(name: String, uid: String? = null): String {
        val lvl = uid?.let { previousRoomUserLevelBadge[it]?.first }
            ?: session.roomPresenceRows.firstOrNull { it.name.equals(name, ignoreCase = true) }?.let { previousRoomUserLevelBadge[it.uid]?.first }
            ?: lookedUpLevels[name.lowercase(Locale.getDefault())]
        return if (lvl != null && lvl > 0) "$name[$lvl]" else name
    }
    // a users doc's level, whether it was saved as a whole number, a decimal or text
    fun levelOfDoc(d: com.google.firebase.firestore.DocumentSnapshot): Long? =
        (d.get("level") as? Number)?.toLong() ?: d.getString("level")?.trim()?.toLongOrNull()
    fun byMod(official: Boolean = false): String =
        if (official || modName == "administrator") "administrator" else "$modName[$myLevelForPresence]"

    // Local-only feedback: adds a bubble to THIS device's chat view without
    // writing to Firestore room_messages, so it's never visible to anyone
    // else in the room. Use this for "you did something wrong" notices
    // (invalid gift name, bad command usage, insufficient coins, etc.) —
    // appendChatMessage() above is for real content everyone should see.
    fun appendLocalChatMessage(
        text: String,
        messageType: String = "chat",
        messageColor: Color? = null
    ) {
        val now = System.currentTimeMillis()
        chatMessages = chatMessages + text
        session.hasReceivedNewRoomMessage = true
        chatMessageTimes = chatMessageTimes + formatChatTimeLabel(Date(now))
        chatMessageColors = chatMessageColors + messageColor
        chatMessageTypes = chatMessageTypes + messageType
        chatMessageImageUrls = chatMessageImageUrls + null
        chatMessageAudioUrls = chatMessageAudioUrls + null
        chatMessageGiftNames = chatMessageGiftNames + null
        chatMessageIds = chatMessageIds + ""
        chatMessageReactions = chatMessageReactions + emptyMap<String, List<String>>()
    }

    fun appendChatMessage(
        text: String,
        messageType: String = "chat",
        messageColor: Color? = null,
        giftName: String? = null
    ) {
        // 🧪 review account: the line shows here only (ReviewMode.kt)
        if (ReviewMode.active) {
            if (ReviewMode.account) {
                // 🧪 only miGlife (and this account) see it — not room_messages
                appDb.collection("room_review_messages").document(roomName).collection("messages").add(
                    mapOf(
                        "text" to text, "sender" to username, "senderUid" to (currentUid ?: ""), "type" to messageType,
                        "giftName" to (giftName ?: ""), "reviewOnly" to true,
                        "createdAt" to FieldValue.serverTimestamp(), "clientCreatedAt" to System.currentTimeMillis()
                    )
                ).addOnFailureListener { appendLocalChatMessage(text, messageType, messageColor) }
                ReviewMode.log("room", roomName, text)
            } else {
                appendLocalChatMessage(text, messageType, messageColor)
            }
            return
        }
        val now = System.currentTimeMillis()
        chatMessages = chatMessages + text
        session.hasReceivedNewRoomMessage = true
        chatMessageTimes = chatMessageTimes + formatChatTimeLabel(Date(now))
        chatMessageColors = chatMessageColors + messageColor
        chatMessageTypes = chatMessageTypes + messageType
        chatMessageImageUrls = chatMessageImageUrls + null
        chatMessageAudioUrls = chatMessageAudioUrls + null
        chatMessageGiftNames = chatMessageGiftNames + giftName
        chatMessageIds = chatMessageIds + ""
        chatMessageReactions = chatMessageReactions + emptyMap<String, List<String>>()
        appDb.collection("room_messages")
            .document(roomName)
            .collection("messages")
            .add(
                mapOf(
                    "text" to text,
                    // A hidden founder's own chat lines keep their name; any other
                    // line they post (kick, silence, announcement …) says "Admin".
                    // (the rules accept only my own name, or "Admin" for a hidden founder —
                    // "administrator" was refused, so the line vanished again)
                    "sender" to (if (isHiddenFounder && !text.startsWith("$username: ")) "Admin" else username),
                    "senderUid" to (currentUid ?: ""),
                    "type" to messageType,
                    "giftName" to (giftName ?: ""),
                    "createdAt" to FieldValue.serverTimestamp(),
                    "clientCreatedAt" to now
                )
            )
            .addOnFailureListener { error ->
                android.util.Log.e(
                    "MIG_CHAT",
                    "Chat message send failed: ${error.message}",
                    error
                )
                // The local optimistic bubble may remain until the next
                // snapshot; explicitly report a real Firestore write failure.
                Toast.makeText(
                    roomMediaContext,
                    "Message could not be sent. Please try again.",
                    Toast.LENGTH_SHORT
                ).show()
            }
    }

    fun appendColoredSystemMessage(text: String, colorName: String) {
        val now = System.currentTimeMillis()
        val shown = "$roomName : $text"
        val color = when (colorName) {
            "red" -> Color.Red
            "green" -> Color(0xFF008000)
            "teal" -> themed(0xFF00A6A6)
            else -> Color.Unspecified
        }
        chatMessages = chatMessages + shown
        session.hasReceivedNewRoomMessage = true
        chatMessageTimes = chatMessageTimes + formatChatTimeLabel(Date(now))
        chatMessageColors = chatMessageColors + color
        chatMessageTypes = chatMessageTypes + "moderation"
        chatMessageImageUrls = chatMessageImageUrls + null
        chatMessageAudioUrls = chatMessageAudioUrls + null
        chatMessageGiftNames = chatMessageGiftNames + null
        chatMessageIds = chatMessageIds + ""
        chatMessageReactions = chatMessageReactions + emptyMap<String, List<String>>()

        appDb.collection("room_messages")
            .document(roomName)
            .collection("messages")
            .add(
                mapOf(
                    "text" to text,
                    // 🛡 BUG FIX (kick / ban line vanished a second after it showed): the
                    // sender was "administrator" for the founder, and the rules only
                    // accept the writer's own name (or "Admin" for a hidden founder), so
                    // the line was refused. The text still says "by administrator".
                    "sender" to (if (isHiddenFounder) "Admin" else username),
                    "senderUid" to (currentUid ?: ""),
                    "type" to "moderation",
                    "moderationColor" to colorName,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            )
    }

    // ==================== 🎨 STICKER MESSAGE ====================
    // A sticker from one of my packs (the rules check I own the pack and the
    // picture is in it). Older apps show it like a photo.
    fun sendSticker(sticker: PickedSticker) {
        val uid = currentUid
        if (uid == null) {
            appendLocalChatMessage("$roomName: Please log in again before sending stickers.")
            return
        }
        appDb.collection("room_messages")
            .document(roomName)
            .collection("messages")
            .add(
                mapOf(
                    "text" to "$username: 🎨 Sticker",
                    "sender" to username,
                    "senderUid" to uid,
                    "type" to "sticker",
                    "imageUrl" to sticker.url,
                    "stickerPack" to sticker.packId,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            )
            .addOnFailureListener { appendLocalChatMessage("Sticker not sent: ${it.localizedMessage ?: "please try again."}") }
    }

    // ==================== IMAGE MESSAGE ====================

    val roomStorage = remember { com.google.firebase.storage.FirebaseStorage.getInstance() }

    fun sendImageMessage(uri: Uri, caption: String = "") {
        if (ReviewMode.active) { appendLocalChatMessage(ReviewMode.NOTE); ReviewMode.log("room_photo", roomName, "📷 photo ${caption.take(200)}"); return }
        // ✍️ C2: the words written with the photo go in the same message
        val cap = caption.trim().take(1000)
        val uid = currentUid
        if (uid == null) {
            appendLocalChatMessage("$roomName: Please log in again before sending photos.")
            return
        }
        val imageId = java.util.UUID.randomUUID().toString()
        val imageRef = roomStorage.reference
            .child("room_images/${storageSafeSegment(roomName)}/$imageId.jpg")

        // Re-encode off the main thread before uploading. The gallery original
        // can be 5-8MB, which is a slow upload on mobile data and is stored and
        // billed at that size forever; the compressed copy is visually the same
        // in a chat bubble. If compression fails for any reason the original is
        // still uploaded, so sending never breaks because of this step.
        luxuryBotScope.launch {
            // 🖼 a GIF / moving sticker goes as it is (squeezed to JPEG it would stop moving)
            val asIs = keepPictureAsIs(roomMediaContext, uri)
            val compressed = if (asIs) null else withContext(Dispatchers.IO) {
                compressImageForUpload(roomMediaContext, uri)
            }
            val uploadUri = if (compressed != null) Uri.fromFile(compressed) else uri

            // Check the file that is actually about to be uploaded, not the one
            // that was picked. A compressed copy is normally a few hundred KB;
            // it is the fallback-to-original path that needs the ceiling. A
            // provider that reports no length (-1) is allowed through rather
            // than failing the send on missing metadata.
            val uploadSize = if (compressed != null) {
                compressed.length()
            } else {
                contentLengthBytes(roomMediaContext, uri)
            }
            if (uploadSize > MaxImageUploadBytes) {
                compressed?.delete()
                appendLocalChatMessage(
                    "$roomName: That photo is ${formatBytes(uploadSize)}. " +
                            "The limit is ${formatBytes(MaxImageUploadBytes)} — please send a smaller one."
                )
                return@launch
            }

            // Same reasoning as the audio path: the room_images rule requires an
            // image/* content type, so it is stated rather than inferred. The
            // compressed copy is always JPEG, and the original fallback is only
            // reached for files the picker already reported as an image.
            val imageMetadata = com.google.firebase.storage.StorageMetadata.Builder()
                .setContentType(
                    if (compressed != null) {
                        "image/jpeg"
                    } else {
                        pictureTypeOf(roomMediaContext, uri)
                    }
                )
                .build()

            // ☁️ R2 first (seeing photos costs nothing there); Firebase Storage when R2 is not set up
            val r2Photo = runCatching {
                R2Upload.fromUri(roomMediaContext, "room_image", uploadUri, if (compressed != null) "image/jpeg" else pictureTypeOf(roomMediaContext, uri), mapOf("room" to roomName))
            }.getOrElse { e ->
                compressed?.delete()
                appendLocalChatMessage("$roomName: Photo not sent: ${e.localizedMessage ?: "please try again."}")
                return@launch
            }
            if (r2Photo != null) {
                compressed?.delete()
                appDb.collection("room_messages").document(roomName).collection("messages").add(
                    mapOf(
                        "text" to "$username: 📷 ${cap.ifEmpty { "Photo" }}", "sender" to username, "senderUid" to uid,
                        "type" to "image", "imageUrl" to r2Photo, "createdAt" to FieldValue.serverTimestamp()
                    ) + (if (cap.isNotEmpty()) mapOf("caption" to cap) else emptyMap())
                )
                return@launch
            }
            imageRef.putFile(uploadUri, imageMetadata)
                .addOnSuccessListener {
                    compressed?.delete()
                    imageRef.downloadUrl
                        .addOnSuccessListener { downloadUri ->
                            appDb.collection("room_messages")
                                .document(roomName)
                                .collection("messages")
                                .add(
                                    mapOf(
                                        "text" to "$username: 📷 ${cap.ifEmpty { "Photo" }}",
                                        "sender" to username,
                                        "senderUid" to uid,
                                        "type" to "image",
                                        "imageUrl" to downloadUri.toString(),
                                        "createdAt" to FieldValue.serverTimestamp()
                                    ) + (if (cap.isNotEmpty()) mapOf("caption" to cap) else emptyMap())
                                )
                        }
                        .addOnFailureListener { error ->
                            android.util.Log.e(
                                "MIG_MEDIA",
                                "Photo download URL failed for ${imageRef.path}",
                                error
                            )
                            // Private to this device only — see
                            // appendLocalChatMessage's own doc comment.
                            // This used to go through appendChatMessage,
                            // which WRITES to the shared room_messages
                            // collection labeled "$roomName: ...", so an
                            // upload failure that only affects the
                            // uploader was showing up as a public system
                            // announcement everyone in the room could see.
                            appendLocalChatMessage(
                                "Photo uploaded but the link failed because ${describeUploadError(error)}."
                            )
                        }
                }
                .addOnFailureListener { error ->
                    compressed?.delete()
                    android.util.Log.e(
                        "MIG_MEDIA",
                        "Photo upload failed for ${imageRef.path} ($uploadSize bytes)",
                        error
                    )
                    // Private to this device only — see the comment just
                    // above. "The room does not allow this upload" and
                    // similar failures are about THIS person's attempt,
                    // not something the rest of the room needs to see.
                    appendLocalChatMessage(
                        "Photo failed because ${describeUploadError(error)}."
                    )
                }
        }
    }

    // Image picker never sends immediately. The selected photo is kept only as a
    // pending attachment until the user explicitly presses SEND. CANCEL discards it.
    var pendingRoomImageUri by remember { mutableStateOf<Uri?>(null) }
    var pendingImagePreviewBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var showImageSendConfirmation by remember { mutableStateOf(false) }

    LaunchedEffect(pendingRoomImageUri) {
        val uri = pendingRoomImageUri
        pendingImagePreviewBitmap = if (uri == null) {
            null
        } else {
            withContext<Bitmap?>(Dispatchers.IO) {
                decodeSampledBitmapFromUri(
                    roomMediaContext,
                    uri,
                    ChatBubbleImageMaxPx,
                    ChatBubbleImageMaxPx
                )
            }
        }
    }

    // ✏️ the photo being edited before it is sent (PhotoEditor.kt)
    var editingRoomImageUri by remember { mutableStateOf<Uri?>(null) }
    // 👑 founders (miglife secret → Founders) may always share videos
    var iAmVideoFounder by remember { mutableStateOf(false) }
    LaunchedEffect(currentUid) { iAmVideoFounder = VideoRules.isFounder() }
    // ✂️ the picked video waits in the video editor (VideoEditor.kt) until Send
    var editingRoomVideoUri by remember { mutableStateOf<Uri?>(null) }
    // 🚫 "You have blocked …!" — a popup only I see
    var blockPopup by remember { mutableStateOf<Pair<String, Boolean>?>(null) }

    // 🎬 VIDEO MESSAGE (R2 room_videos/…; the server refuses people without permission)
    fun sendRoomVideo(uri: Uri, edit: VideoEdit? = null) {
        if (ReviewMode.active) { appendLocalChatMessage(ReviewMode.NOTE); ReviewMode.log("room_video", roomName, "🎬 video"); return }
        val uid = currentUid ?: return
        if (!(isMainFounderName(username) || iAmVideoFounder || sharePermAllowed(shareTable, myShopBadgesForPresence, "video"))) { appendLocalChatMessage("$roomName: 🔒 Video sharing is not allowed for your role."); return }
        val cap = message.trim().take(1000)
        appendLocalChatMessage("$roomName: 🎬 Sending video…")
        luxuryBotScope.launch {
            // ⏱️ length check + 📉 made smaller when over 50 MB (VideoRules.kt)
            val (upUri, secs) = runCatching {
                var lastQuarter = -1
                VideoRules.prepareEdited(roomMediaContext, uri, edit, VideoRules.maxSeconds(shareTable)) { stage ->
                    // progress only at 0 / 25 / 50 / 75 % (not a new line every half second)
                    val pct = Regex("(\\d+)%").find(stage)?.groupValues?.get(1)?.toIntOrNull()
                    val q = if (pct == null) -2 else pct / 25
                    if (q != lastQuarter) { lastQuarter = q; appendLocalChatMessage("$roomName: $stage") }
                }
            }.getOrElse { e -> appendLocalChatMessage("$roomName: ${e.localizedMessage ?: "Video not sent."}"); return@launch }
            val type = if (upUri != uri) "video/mp4" else (roomMediaContext.contentResolver.getType(uri) ?: "video/mp4").let { if (it == "video/3gpp") "video/mp4" else it }
            val url = runCatching { R2Upload.fromUri(roomMediaContext, "room_video", upUri, type, mapOf("room" to roomName, "seconds" to secs)) }
                .getOrElse { e -> appendLocalChatMessage("$roomName: Video not sent: ${e.localizedMessage ?: "please try again."}"); return@launch }
            if (upUri != uri) runCatching { java.io.File(upUri.path.orEmpty()).delete() }
            if (url == null) { appendLocalChatMessage("$roomName: Video sharing is not ready yet."); return@launch }
            appDb.collection("room_messages").document(roomName).collection("messages").add(
                mapOf(
                    "text" to "$username: 🎬 ${cap.ifEmpty { "Video" }}", "sender" to username, "senderUid" to uid,
                    "type" to "video", "videoUrl" to url, "createdAt" to FieldValue.serverTimestamp()
                ) + (if (cap.isNotEmpty()) mapOf("caption" to cap) else emptyMap())
            )
            if (cap.isNotEmpty()) message = ""
        }
    }

    val pickRoomImageLauncher = androidx.activity.compose.rememberLauncherForActivityResult(
        contract = androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia()
    ) { uri: Uri? ->
        if (uri != null) {
            if (roomMediaContext.contentResolver.getType(uri)?.startsWith("video/") == true) {
                editingRoomVideoUri = uri
                return@rememberLauncherForActivityResult
            }
            // C2: no "Send this photo?" box — the photo waits in the message box;
            // ➤ sends it with whatever is written (or alone)
            pendingRoomImageUri = uri
            RoomFront.focus(roomName)
        }
    }

    // ==================== VOICE MESSAGE ====================

    var isRecordingVoice by remember { mutableStateOf(false) }
    var voiceRecordingStartedAt by remember { mutableLongStateOf(0L) }
    var voiceElapsedSeconds by remember { mutableIntStateOf(0) }
    var voiceRecorder by remember { mutableStateOf<android.media.MediaRecorder?>(null) }
    var voiceOutputFile by remember { mutableStateOf<java.io.File?>(null) }
    // A finished recording waiting in the chat box for SEND or CANCEL (no popups).
    var pendingVoiceFile by remember { mutableStateOf<java.io.File?>(null) }
    var pendingVoiceSeconds by remember { mutableIntStateOf(0) }

    fun sendVoiceMessage(file: java.io.File) {
        if (ReviewMode.active) { appendLocalChatMessage(ReviewMode.NOTE); ReviewMode.log("room_voice", roomName, "🎤 voice message"); return }
        val uid = currentUid
        if (uid == null) {
            appendLocalChatMessage("$roomName: Please log in again before sending voice messages.")
            return
        }
        val audioId = java.util.UUID.randomUUID().toString()
        val audioRef = roomStorage.reference
            .child("room_audio/${storageSafeSegment(roomName)}/$audioId.m4a")

        if (!file.exists() || file.length() == 0L) {
            appendLocalChatMessage("$roomName: The recording is empty, so nothing was sent.")
            return
        }

        // The Storage rule for room_audio only accepts an explicit audio MIME
        // type. Without metadata, Firebase guesses from the file extension via
        // MimeTypeMap, and plenty of devices have no entry for "m4a" — the
        // upload then arrives as application/octet-stream and the rule rejects
        // it. MPEG_4 output with an AAC encoder is audio/mp4.
        val audioMetadata = com.google.firebase.storage.StorageMetadata.Builder()
            .setContentType("audio/mp4")
            .build()

        // ☁️ R2 first; Firebase Storage when R2 is not set up
        luxuryBotScope.launch {
        val r2Voice = runCatching {
            R2Upload.fromUri(roomMediaContext, "room_audio", Uri.fromFile(file), "audio/mp4", mapOf("room" to roomName))
        }.getOrElse { e ->
            appendLocalChatMessage("$roomName: Voice message failed: ${e.localizedMessage ?: "please try again."}")
            return@launch
        }
        if (r2Voice != null) {
            appDb.collection("room_messages").document(roomName).collection("messages").add(
                mapOf(
                    "text" to "$username: 🎤 Voice message", "sender" to username, "senderUid" to uid,
                    "type" to "voice", "audioUrl" to r2Voice, "createdAt" to FieldValue.serverTimestamp()
                )
            )
            file.delete()
            return@launch
        }
        audioRef.putFile(Uri.fromFile(file), audioMetadata)
            .addOnSuccessListener {
                audioRef.downloadUrl
                    .addOnSuccessListener { downloadUri ->
                        appDb.collection("room_messages")
                            .document(roomName)
                            .collection("messages")
                            .add(
                                mapOf(
                                    "text" to "$username: 🎤 Voice message",
                                    "sender" to username,
                                    "senderUid" to uid,
                                    "type" to "voice",
                                    "audioUrl" to downloadUri.toString(),
                                    "createdAt" to FieldValue.serverTimestamp()
                                )
                            )
                        file.delete()
                    }
                    .addOnFailureListener { error ->
                        android.util.Log.e(
                            "MIG_MEDIA",
                            "Voice download URL failed for ${audioRef.path}",
                            error
                        )
                        appendLocalChatMessage(
                            "$roomName: Voice message uploaded but the link failed because ${describeUploadError(error)}."
                        )
                    }
            }
            .addOnFailureListener { error ->
                android.util.Log.e(
                    "MIG_MEDIA",
                    "Voice upload failed for ${audioRef.path} (${file.length()} bytes)",
                    error
                )
                appendLocalChatMessage(
                    "$roomName: Voice message failed because ${describeUploadError(error)}."
                )
            }
        }
    }

    // Stops recording but NEVER sends automatically. The recorded file waits in
    // the chat box itself, where the user taps SEND or CANCEL.
    fun stopVoiceRecordingForReview() {
        val recorder = voiceRecorder
        val outFile = voiceOutputFile
        val recordedSeconds = if (voiceRecordingStartedAt > 0L) {
            ((System.currentTimeMillis() - voiceRecordingStartedAt) / 1000L)
                .coerceIn(1L, (MaxVoiceRecordingMs / 1000).toLong()).toInt()
        } else 0
        isRecordingVoice = false
        voiceRecordingStartedAt = 0L
        voiceRecorder = null
        voiceOutputFile = null
        if (recorder == null) return
        try {
            recorder.stop()
        } catch (e: Exception) {
            // A recording stopped almost immediately can throw. Discard that file.
            android.util.Log.w("MIG_VOICE", "Voice recorder stop() threw, discarding clip: ${e.message}")
        }
        recorder.release()
        if (outFile != null && outFile.exists() && outFile.length() > 0L) {
            pendingVoiceFile = outFile
            pendingVoiceSeconds = recordedSeconds
        } else {
            outFile?.delete()
        }
    }

    fun startVoiceRecording() {
        val outFile = java.io.File(
            roomMediaContext.cacheDir,
            "voice_${System.currentTimeMillis()}.m4a"
        )
        val recorder = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
            android.media.MediaRecorder(roomMediaContext)
        } else {
            @Suppress("DEPRECATION")
            android.media.MediaRecorder()
        }
        try {
            recorder.setAudioSource(android.media.MediaRecorder.AudioSource.MIC)
            recorder.setOutputFormat(android.media.MediaRecorder.OutputFormat.MPEG_4)
            recorder.setAudioEncoder(android.media.MediaRecorder.AudioEncoder.AAC)
            recorder.setAudioChannels(1)
            recorder.setAudioSamplingRate(VoiceRecordingSampleRate)
            recorder.setAudioEncodingBitRate(VoiceRecordingBitRate)
            recorder.setMaxDuration(MaxVoiceRecordingMs)
            recorder.setOnInfoListener { _, what, _ ->
                if (what == android.media.MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED) {
                    // This callback does not arrive on the main thread, and
                    // stopVoiceRecordingForReview() writes Compose state, so the
                    // hand-off has to be explicit. The recording is stopped for
                    // review — never sent automatically, same as a manual stop.
                    luxuryBotScope.launch {
                        stopVoiceRecordingForReview()
                    }
                }
            }
            recorder.setOutputFile(outFile.absolutePath)
            recorder.prepare()
            recorder.start()
            voiceRecorder = recorder
            voiceOutputFile = outFile
            voiceRecordingStartedAt = System.currentTimeMillis()
            isRecordingVoice = true
        } catch (e: Exception) {
            appendLocalChatMessage("$roomName: Could not start recording. ${e.localizedMessage ?: "Please try again."}")
        }
    }

    val micPermissionLauncher = androidx.activity.compose.rememberLauncherForActivityResult(
        contract = androidx.activity.result.contract.ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            // Click mode: the user tapped 🎤 to record, so start right away.
            startVoiceRecording()
        } else {
            appendLocalChatMessage("$roomName: Microphone permission is needed to send voice messages.")
        }
    }

    fun hasMicPermission(): Boolean =
        androidx.core.content.ContextCompat.checkSelfPermission(
            roomMediaContext,
            android.Manifest.permission.RECORD_AUDIO
        ) == android.content.pm.PackageManager.PERMISSION_GRANTED

    // CLICK TO RECORD: tap 🎤 once to start (no popup), tap ■ to stop.
    // The clip then waits in the chat box with ✕ (cancel) and ➤ (send).
    fun onMicButtonTapped() {
        if (isRecordingVoice) {
            stopVoiceRecordingForReview()
            return
        }
        if (pendingVoiceFile != null) {
            Toast.makeText(roomMediaContext, "Send or cancel the recording first.", Toast.LENGTH_SHORT).show()
            return
        }
        if (hasMicPermission()) {
            startVoiceRecording()
        } else {
            micPermissionLauncher.launch(android.Manifest.permission.RECORD_AUDIO)
        }
    }

    fun discardPendingVoice() {
        pendingVoiceFile?.delete()
        pendingVoiceFile = null
        pendingVoiceSeconds = 0
    }

    fun sendPendingVoice() {
        val file = pendingVoiceFile ?: return
        pendingVoiceFile = null
        pendingVoiceSeconds = 0
        sendVoiceMessage(file)
    }

    // Live counter next to the mic button. Derived from the recorder's start
    // time rather than counted up independently, so it stays honest if the tick
    // is delayed by a busy main thread.
    LaunchedEffect(isRecordingVoice, voiceRecordingStartedAt) {
        if (!isRecordingVoice) {
            voiceElapsedSeconds = 0
            return@LaunchedEffect
        }
        while (isRecordingVoice) {
            val elapsed = System.currentTimeMillis() - voiceRecordingStartedAt
            voiceElapsedSeconds = (elapsed / 1000L)
                .coerceIn(0L, (MaxVoiceRecordingMs / 1000).toLong())
                .toInt()
            delay(250L)
        }
    }

    // Leaving the room (or the process being torn down) while recording used to
    // leave the MediaRecorder holding the microphone open with no way to get it
    // back short of killing the app. Releasing on dispose also discards the
    // half-finished file rather than leaving it in the cache directory.
    DisposableEffect(Unit) {
        onDispose {
            voiceRecorder?.let { recorder ->
                runCatching { recorder.stop() }
                runCatching { recorder.release() }
            }
            voiceRecorder = null
            voiceOutputFile?.delete()
            voiceOutputFile = null
            isRecordingVoice = false
            voiceRecordingStartedAt = 0L
            // An unsent recording is dropped when leaving the room.
            pendingVoiceFile?.delete()
            pendingVoiceFile = null
        }
    }

    // 1) Current + Previous 1 Bot Result
    // 2) Current + Previous 1 Live Betting message
    // 3) Current + Previous 1 normal Chat message
    //
    // Older messages in the same category are automatically deleted.
    // This keeps the Firestore room feed small without deleting the two
    // most recent messages users still need to see.
    fun keepLatestTwoMessagesPerType(onDone: () -> Unit) {
        val messagesRef = appDb.collection("room_messages")
            .document(roomName)
            .collection("messages")

        messagesRef.get()
            .addOnSuccessListener { snapshot ->
                val resultDocs = mutableListOf<com.google.firebase.firestore.DocumentSnapshot>()
                val liveBetDocs = mutableListOf<com.google.firebase.firestore.DocumentSnapshot>()
                val chatDocs = mutableListOf<com.google.firebase.firestore.DocumentSnapshot>()
                val mediaDocs = mutableListOf<com.google.firebase.firestore.DocumentSnapshot>()

                snapshot.documents.sortedBy { safeCreatedAtMillis(it, Long.MAX_VALUE) }.forEach { doc ->
                    val text = doc.getString("text").orEmpty()

                    when {
                        doc.getString("type") == "room_entry" ||
                                doc.getString("type") == "room_leave" -> {
                            // Keep live room entry/leave notices. They must never
                            // be classified as normal chat and deleted by cleanup.
                        }

                        // Photos and voice notes are NOT throwaway chat lines. They
                        // used to fall into the else branch below and get deleted
                        // two messages later, which made the whole feature look
                        // broken in the Luxury Bot room where cleanup runs every
                        // round. They get their own, much larger allowance.
                        doc.getString("type") == "image" ||
                                doc.getString("type") == "voice" ||
                                doc.getString("type") == "sticker" -> {
                            mediaDocs.add(doc)
                        }

                        text.startsWith("Luxury Bot: Result", ignoreCase = true) -> {
                            resultDocs.add(doc)
                        }

                        // Accepted betting messages created by placeBet().
                        text.startsWith("👻 Luxury Bot:", ignoreCase = true) &&
                                text.contains(" placed ", ignoreCase = true) &&
                                text.contains(" coins on ", ignoreCase = true) -> {
                            liveBetDocs.add(doc)
                        }

                        else -> {
                            chatDocs.add(doc)
                        }
                    }
                }

                val batch = appDb.batch()

                // Keep all accepted betting messages.
                // Each bet must remain a separate chat message so the feed follows
                // the Luxury Bot behavior: every accepted bid is visible, while the
                // Bets: line inside each message shows the cumulative total.
                // Result/chat cleanup is still limited to the latest two items.
                listOf(resultDocs, chatDocs).forEach { docs ->
                    if (docs.size > 2) {
                        docs.dropLast(2).forEach { doc ->
                            batch.delete(doc.reference)
                        }
                    }
                }

                // Media keeps a far longer tail, and each removed document also
                // has its Storage object deleted so the bucket does not fill up
                // with files no message points at any more.
                if (mediaDocs.size > MaxRoomMediaMessages) {
                    mediaDocs.dropLast(MaxRoomMediaMessages).forEach { doc ->
                        deleteChatMediaFor(doc)
                        batch.delete(doc.reference)
                    }
                }

                batch.commit()
                    .addOnCompleteListener {
                        // Cleanup failure must never block the new Result.
                        onDone()
                    }
            }
            .addOnFailureListener {
                onDone()
            }
    }

    // Admin Staff only can stop a running Luxury Bot round.
    // The current app has no separate role field, so these are the
    // existing admin/staff IDs recognized by the room.
    // =========================================================
    // LIVE MEMBER ROLE / POWER
    // ---------------------------------------------------------
    // Admin/Staff membership comes from the user's Firestore role.
    // This replaces the old hard-coded username-only power check.
    // miglife remains the Owner.
    // =========================================================
    var currentMemberRole by remember(currentUid) { mutableStateOf("") }
    // Guards the lock-enforcement effect below so a real admin/mod is never
    // bounced out of a locked room just because their role hasn't loaded
    // yet — only "checked and confirmed not staff" triggers a kick, not
    // "haven't heard back yet".
    var currentRoleLoaded by remember(currentUid) { mutableStateOf(false) }

    DisposableEffect(currentUid) {
        val uid = currentUid
        if (uid == null) {
            currentMemberRole = ""
            currentRoleLoaded = true
            onDispose { }
        } else {
            val registration = appDb.collection("users")
                .document(uid)
                .addSnapshotListener { doc, _ ->
                    currentMemberRole = doc?.getString("role")
                        .orEmpty()
                        .trim()
                        .lowercase(Locale.getDefault())
                        .replace('-', '_')
                        .replace(' ', '_')
                    currentRoleLoaded = true
                }
            onDispose { registration.remove() }
        }
    }

    val isOwnerUser =
        isMainFounderName(username)

    val isAdminStaff =
        isOwnerUser || isHiddenFounder ||
                currentMemberRole in setOf("admin", "staff", "superadmin")

    // Admin = room administrator. Staff = room moderator.
    // A hidden founder is both, everywhere.
    val isRoomAdmin =
        isOwnerUser || isHiddenFounder ||
                currentMemberRole in setOf("admin", "superadmin")

    val isRoomMod =
        isHiddenFounder ||
        currentMemberRole in setOf("staff", "admin", "superadmin")

    // Running kick votes of this room (written only by the voteKick Cloud Function).
    DisposableEffect(roomName) {
        val votesRegistration = appDb.collection("room_votekicks").document(roomName)
            .collection("votes")
            .whereEqualTo("status", "open")
            .addSnapshotListener { voteSnap, _ ->
                if (voteSnap == null) return@addSnapshotListener
                activeKickVotes = voteSnap.documents.mapNotNull { voteDoc ->
                    val target = voteDoc.getString("target").orEmpty()
                    if (target.isBlank()) return@mapNotNull null
                    KickVoteUi(
                        target = target,
                        startedBy = voteDoc.getString("startedByName").orEmpty(),
                        voterUids = (voteDoc.get("voters") as? List<*>)?.mapNotNull { it?.toString() }.orEmpty(),
                        needed = (voteDoc.getLong("needed") ?: 5L).toInt(),
                        expiresAtMillis = voteDoc.getLong("expiresAtMillis") ?: 0L
                    )
                }
            }
        onDispose { votesRegistration.remove() }
    }
    LaunchedEffect(activeKickVotes.isNotEmpty(), appInForeground) {
        while (activeKickVotes.isNotEmpty() && appInForeground) {
            kickVoteNow = System.currentTimeMillis()
            delay(1_000L)
        }
    }

    // ---- Private-room roles ----
    //   Owner       — everything: makes Super Mods (/smod) and Mods (/mod), kick, ban, unban,
    //                 lock/unlock, silence/unsilence, changes the room's settings.
    //   Super Mod   — same, except it cannot make or remove other Super Mods.
    //   Mod         — kick, ban, unban, lock/unlock, silence/unsilence.
    // The app's own admin / staff (and migwith) keep their power over every room.
    val isAppStaffHere = isRoomAdmin || isRoomMod
    val isThisRoomOwner = currentUid != null && roomOwnerUid.isNotBlank() && roomOwnerUid == currentUid
    val isPrivateSuperMod = roomIsUserRoom && username.lowercase(Locale.getDefault()) in roomSuperMods
    val isPrivateRoomMod = roomIsUserRoom && username.lowercase(Locale.getDefault()) in roomModerators
    val canManagePrivateRoom = roomIsUserRoom && (isThisRoomOwner || isPrivateSuperMod || isAppStaffHere)
    val canAssignSuperMod = roomIsUserRoom && (isThisRoomOwner || isRoomAdmin)
    val canModeratePrivate = roomIsUserRoom && (canManagePrivateRoom || isPrivateRoomMod)
    val canKickPrivate = roomIsUserRoom && canModeratePrivate
    // 🛡 A PUBLIC room's own mod (miglife made them with /mod in this room):
    // kick, bump, mute, silence and lock HERE only — no ban (the rules check it).
    val isPublicRoomMod = !roomIsUserRoom && !isAppStaffHere &&
        username.lowercase(Locale.getDefault()) in roomModerators
    // owner / super mod / mod of a private room, or a public room's own mod
    val canModerateHere = canModeratePrivate || isPublicRoomMod
    // Kick User: the room's authorities kick directly. Public Kick is different: it exists
    // only in PUBLIC rooms, where anybody may start / join a vote (5 votes in 60 seconds).
    val canKickHere = if (roomIsUserRoom) canKickPrivate else (isAppStaffHere || isPublicRoomMod)
    val canVoteKick = !roomIsUserRoom && roomPublicKick && !isAppStaffHere && !isPublicRoomMod
    // 🌈 VIP Subscription holders may always share pictures and voice.
    // 🔐 Share Permissions table (miglife sets it): only the rows a user holds may
    // share pictures / voice. miglife (the main founder) is always allowed.
    // 🛡 (2026-11) a private room's owner, Super Mods and mods may always share pictures and
    // voice in that room — no Share Permission needed (videos still follow the table)
    val canShareMedia = isMainFounderName(username) || canModeratePrivate || sharePermAllowed(shareTable, myShopBadgesForPresence, "picture")
    val canShareVoice = isMainFounderName(username) || canModeratePrivate || sharePermAllowed(shareTable, myShopBadgesForPresence, "voice")
    // 🎬 room video: only the rows miglife switched "video" on for (the server checks again)
    val canShareVideo = isMainFounderName(username) || iAmVideoFounder || sharePermAllowed(shareTable, myShopBadgesForPresence, "video")

    // This person's own notification switch for the room (Room Info -> Room Notification).
    val roomNotifyPrefs = remember {
        roomMediaContext.getSharedPreferences("room_notify_prefs", Context.MODE_PRIVATE)
    }
    var roomNotifyOn by remember(roomName) { mutableStateOf(roomNotifyPrefs.getBoolean("notify_$roomName", true)) }
    val roomFavoritePrefs = remember(currentUid) {
        roomMediaContext.getSharedPreferences("mig_room_prefs_$currentUid", Context.MODE_PRIVATE)
    }
    var isFavoriteRoom by remember(roomName, currentUid) {
        mutableStateOf(roomFavoritePrefs.getStringSet("favorites", emptySet()).orEmpty().contains(roomName))
    }

    // Room LOCK enforcement: anyone who isn't this room's admin/mod can't
    // come IN while the room is locked. People already inside when an
    // admin/mod locks it stay in (miglife asked) — the lock only stops new
    // entries. isRoomAdmin/isRoomMod depend on an async role
    // fetch, so this only fires once currentMemberRole has actually loaded
    // for a signed-in user (avoids bouncing a real admin before their role
    // arrives).
    val roomLockContext = androidx.compose.ui.platform.LocalContext.current
    // Set once the server showed this room UNLOCKED while it was open here, or
    // my spot was already in the room (coming back to a visit) → I was inside
    // before any lock, so a lock never sends me out.
    var insideBeforeLock by remember(roomName, currentUid) { mutableStateOf(false) }
    LaunchedEffect(
        isRoomLocked, isRoomAdmin, isRoomMod, currentUid, currentRoleLoaded, roomDocLoaded, canModerateHere,
        insideBeforeLock, roomPresenceExistedBeforeThisSession
    ) {
        if (
            isRoomLocked && currentUid != null && currentRoleLoaded && roomDocLoaded &&
            !isRoomAdmin && !isRoomMod && !canModerateHere &&
            !insideBeforeLock && roomPresenceExistedBeforeThisSession != true
        ) {
            Toast.makeText(roomLockContext, "This room is locked by an admin/mod.", Toast.LENGTH_LONG).show()
            onBack()
        }
    }

    // ENTRY LEVEL (every room, public or private): below the room's minimum level you
    // can't come IN. Someone already inside when the level is raised stays in (like the
    // lock). Never blocked: the app's owner / admins / staff, and in a private room its
    // owner, Super Mods and Mods.
    var insideBeforeLevel by remember(roomName, currentUid) { mutableStateOf(false) }
    LaunchedEffect(
        roomLockLevel, myLevelForPresence, myProfileLoadedForPresence, roomDocLoaded,
        isAppStaffHere, canManagePrivateRoom, isPrivateRoomMod, isPublicRoomMod, currentRoleLoaded,
        roomPresenceExistedBeforeThisSession
    ) {
        val levelChecked = roomDocLoaded && myProfileLoadedForPresence && currentRoleLoaded
        val tooLow = roomLockLevel > 0 && levelChecked &&
            !isAppStaffHere && !canManagePrivateRoom && !isPrivateRoomMod && !isPublicRoomMod &&
            myLevelForPresence < roomLockLevel.toLong()
        // let in once → inside; a later, higher level keeps me in
        if (levelChecked && !tooLow) insideBeforeLevel = true
        if (tooLow && !insideBeforeLevel && roomPresenceExistedBeforeThisSession != true) {
            Toast.makeText(
                roomLockContext,
                "This room needs level $roomLockLevel or higher.",
                Toast.LENGTH_LONG
            ).show()
            onBack()
        }
    }

    // Real room presence: one Firestore document per authenticated user.
    // The document is refreshed while the room is open and removed on leave.
    val roomGameRef = remember(roomName) {
        appDb.collection("room_game").document(roomName)
    }

    // Room moderation state. Mute blocks chat only; betting is intentionally
    // handled before the mute/silence check in handleCommand().
    DisposableEffect(roomName, currentUid, username) {
        val userModerationRef = appDb.collection("room_moderation")
            .document(roomName)
            .collection("users")
            .document(username.lowercase(Locale.getDefault()))
        val roomModerationRef = appDb.collection("room_moderation").document(roomName)

        val userRegistration = userModerationRef.addSnapshotListener { doc, _ ->
            // A hidden founder can never be muted, banned or kicked from a room.
            if (MyFounderPerms.isHiddenFounder && !isMainFounderName(username)) {
                isMuted = false
                isBanned = false
                return@addSnapshotListener
            }
            isMuted = doc?.getBoolean("muted") == true
            isBanned = doc?.getBoolean("banned") == true
            // 👢 Kicked less than 30 minutes ago (kickedAt) — even after the
            // "kicked" flag was cleared — can't come back in yet.
            val kickedAtMs = doc?.getTimestamp(
                "kickedAt",
                com.google.firebase.firestore.DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
            )?.toDate()?.time ?: 0L
            val kickLeftMs = if (kickedAtMs > 0L) kickedAtMs + KICK_MINUTES * 60_000L - System.currentTimeMillis() else 0L
            val kickedNow = doc?.getBoolean("kicked") == true || kickLeftMs > 0L
            if (isBanned) {
                showBanDialog = true
            } else if (kickedNow && !removedFromRoom) {
                // (never more than 30: a phone clock a little behind showed "31 min left")
                kickMinutesLeft = if (kickLeftMs > 0L) ((kickLeftMs + 59_999L) / 60_000L).toInt().coerceIn(1, KICK_MINUTES) else KICK_MINUTES
                wasBumped = doc?.getBoolean("bumped") == true && doc?.getBoolean("kicked") == true && kickLeftMs <= 0L
                showKickDialog = true
            }
            // 👢🚫 Kicked or banned: take my spot out of the room right away and
            // stop the heartbeat — it used to put the spot straight back (with a
            // new "has entered"), so the person never left the member list.
            if ((isBanned || kickedNow) && !removedFromRoom) {
                removedFromRoom = true
                currentUid?.let { uid ->
                    appDb.collection("room_presence").document(roomName)
                        .collection("users").document(uid).delete()
                }
            }
        }
        val roomRegistration = roomModerationRef.addLiveSnapshotListener { doc, _ ->
            isRoomSilenced = doc?.getBoolean("silenced") == true
            isRoomLocked = doc?.getBoolean("locked") == true
            // the server says "not locked" while I'm here → I'm inside; a later lock keeps me in
            if (doc != null && !doc.isFromCache && !isRoomLocked) insideBeforeLock = true
            roomAnnouncement = doc?.getString("announcement").orEmpty()
            if (pinnedAnnouncement == null && doc != null) pinnedAnnouncement = roomAnnouncement
            roomAnnouncementBy = doc?.getString("announcementBy").orEmpty()
        }

        onDispose {
            userRegistration.remove()
            roomRegistration.remove()
        }
    }

    // Live listener (not a one-time get) so that when migwith changes the
    // owner from the Room Info management screen, anyone already sitting in
    // this room sees the "This room is managed by:" banner update right
    // away, without needing to leave and re-enter the room.
    DisposableEffect(roomName) {
        val registration = appDb.collection("rooms").document(roomName)
            .addLiveSnapshotListener { doc, _ ->
                // Also true when the room has no document (official rooms).
                roomDocLoaded = true
                if (doc != null && doc.exists()) {
                    roomDescription = doc.getString("description").orEmpty()
                    roomPrivacy = doc.getString("privacy") ?: "Public"
                    roomMaxUsers = (doc.getLong("maxUsers") ?: 50L).toString()
                    loadedMaxUsers = doc.getLong("maxUsers") ?: 50L
                    roomOwnerName = doc.getString("ownerName").orEmpty()
                    roomCapacityEnforced = doc.getBoolean("capacityEnforced")
                        ?: (doc.getBoolean("capacityByLevel") == true)
                    // A room made by migwith is a PUBLIC room (privacy "Public"); a room made by
                    // anybody else is always a PRIVATE room (privacy "Private").
                    roomIsUserRoom = doc.getString("category") == "user" &&
                            (doc.getString("privacy") ?: "Private") != "Public"
                    roomOwnerUid = doc.getString("ownerUid").orEmpty()
                    roomLockLevel = (doc.getLong("lockLevel") ?: 0L).toInt()
                    roomPublicKick = doc.getBoolean("publicKick") ?: false
                    roomAllowMedia = doc.getBoolean("allowMedia") ?: true
                    roomAllowVideo = doc.getBoolean("allowVideo") ?: true
                    roomModerators = (doc.get("moderators") as? List<*>)
                        ?.mapNotNull { it?.toString()?.trim()?.lowercase(Locale.getDefault())?.ifBlank { null } }
                        .orEmpty()
                    roomSuperMods = (doc.get("superMods") as? List<*>)
                        ?.mapNotNull { it?.toString()?.trim()?.lowercase(Locale.getDefault())?.ifBlank { null } }
                        .orEmpty()
                }
            }
        onDispose { registration.remove() }
    }
    // ==================== WHO MAY BE INVISIBLE ====================
    // "Login as Invisible" and the Presence Status "INVISIBLE" option only work
    // for people allowed to hide:
    //   • ONLY the Founder, official Admins and Staff — in every room.
    //     (A private room's owner / Super Mods can no longer hide.)
    // Everybody else enters normally: presence doc written, "has entered" /
    // "has left" shown. (This was the real reason many people's "has entered"
    // never appeared: anyone could tick "Login as Invisible" — and the tick is
    // remembered on the phone — so they silently entered every room hidden.)
    // 🚫 Now NOBODY may be invisible (miglife asked) — only miglife's Switch Account view.
    val invisibleAllowedHere = FounderSwitchState.active || ReviewMode.active
    val isInvisibleInRoom = rawInvisibleInRoom && invisibleAllowedHere
    // "Login as Offline" only shows Offline on the profile — in a room the
    // person is there as usual (entered / left lines, people list: Online).
    val myPresenceStatusInRoom =
        if (rawPresenceStatusInRoom == "OFFLINE") "ONLINE"
        else if (rawPresenceStatusInRoom == "INVISIBLE" && !invisibleAllowedHere) "ONLINE" else rawPresenceStatusInRoom
    // Either setting hides the has-entered/has-left announcement (a single
    // shared room_messages write with no per-viewer version), even though
    // only isInvisibleInRoom also skips the presence doc write itself.
    val myAnnouncementHiddenInRoom = isInvisibleInRoom || myPresenceStatusInRoom == "INVISIBLE"
    // Entering waits until the settings, this person's role AND the room's
    // details are all loaded — otherwise a Staff member could be announced
    // before their role arrived, or a normal user hidden before it was checked.
    val myPresenceSettingsReady = myPresenceSettingsLoaded && currentRoleLoaded && roomDocLoaded

    var roomUsernames by session::roomUsernames
    LaunchedEffect(roomName, username) {
        if (roomUsernames.isEmpty() && username.isNotBlank() && username != "User") {
            roomUsernames = listOf(username)
        }
    }
    var roomUserActivities by session::roomUserActivities
    var currentActivity by session::currentActivity
    var roomPresenceRows by session::roomPresenceRows
    var roomLeftAt by session::roomLeftAt
    var roomEnteredAt by session::roomEnteredAt
    // Latest chat message time per person in this room (from the messages we
    // already have — no extra reads). Someone who is TALKING is in the room,
    // whatever a "has left" line says.
    val roomLastChatAt = remember(roomName) { java.util.concurrent.ConcurrentHashMap<String, Long>() }

    // Builds "Currently in this room" (and everything that uses it, e.g. the
    // participants list and the Gift Shower recipients) from the presence rows.
    // Anyone with a "has left" notice NEWER than their last heartbeat is dropped
    // immediately: the ID disappears the moment the notice does, even if their
    // presence document is slow to go or briefly comes back.
    fun recomputeRoomUsers() {
        val names = mutableListOf<String>()
        val activities = mutableMapOf<String, String>()
        roomPresenceRows.forEach { row ->
            val leftAt = roomLeftAt[row.uid]
            if (leftAt != null && row.lastSeen != null && leftAt >= row.lastSeen &&
                (roomLastChatAt[row.uid] ?: 0L) <= leftAt) return@forEach
            // FIX ("go. has left, but still in Currently in this room"): the
            // person's presence spot can be touched again a moment AFTER their
            // "has left" (a last heartbeat from a closing app / the web
            // version), so lastSeen ended up newer than the leave and they
            // stayed in the list forever. A "has left" now wins unless a newer
            // "has entered" came after it — or the person really kept being
            // active for 5+ minutes after it.
            if (leftAt != null) {
                // BUG FIX ("lomi has left" but lomi kept chatting): a message
                // sent AFTER the "has left" means they are still here.
                val enteredAt = maxOf(roomEnteredAt[row.uid] ?: 0L, roomLastChatAt[row.uid] ?: 0L)
                val activeLongAfter = row.lastSeen != null && row.lastSeen > leftAt + 5 * 60_000L
                if (enteredAt <= leftAt && !activeLongAfter) return@forEach
            }
            names.add(row.name)
            activities[row.name] = row.activity
        }
        // Keep this user's own ID visible before serverTimestamp is resolved.
        if (username.isNotBlank() && username != "User" && names.none { it == username }) {
            names.add(username)
            activities[username] = currentActivity
        }
        val sorted = names.distinct().sortedBy { it.lowercase(Locale.getDefault()) }
        roomUsernames = sorted
        roomUserActivities = sorted.associateWith { name ->
            activities[name].orEmpty().ifBlank { "In Room" }
        }
    }

    // INSTANT LIST: the Chat Rooms page already watches every room's presence,
    // so the people in this room are known before it opens. Show them on the
    // very first frame instead of only "my own name" until Firestore answers.
    remember(roomName) {
        if (roomPresenceRows.isEmpty()) {
            RoomPresencePeek[roomName]?.let { roomPresenceRows = it }
        }
        if (roomPresenceRows.isNotEmpty() || roomUsernames.isEmpty()) recomputeRoomUsers()
        true
    }

    // =========================================================
    // ROOM MEMBER ROLE COLORS
    // Admin / Staff / Mentor / Merchant / Normal User
    // =========================================================
    fun roomRoleColor(roleValue: String?): Color {
        val role = roleValue
            ?.trim()
            ?.lowercase(Locale.getDefault())
            ?.replace('-', '_')
            ?.replace(' ', '_')
            .orEmpty()

        return when (role) {
            "owner", "ceo", "executive", "executive_board" ->
                Gold                    // Owner (migwith only) = Gold — same shade used everywhere

            "admin", "administrator", "superadmin" ->
                Color(0xFFF39C12)       // Admin = orange-amber #F39C12 (miglife)

            "staff" ->
                Color(0xFF25A60D)       // Staff = deep green (the neon one is hard to read on white; same as web)

            "mentor" ->
                Color(0xFFCC0000)       // Mentor = deep red #CC0000 (miglife)

            "merchant" ->
                Color(0xFF9C27B0)       // Merchant = Purple

            "elite", "elite_user" ->
                Color(0xFF00E5FF)        // Elite = Cyan (the same in every theme)

            "country_representative", "countryrep", "country_rep" ->
                Color(0xFF9E6011)        // 🌍 Country Representative = #9E6011 (miglife)

            "user", "normal", "normal_user", "regular", "regular_user", "" ->
                Color(0xFF3984D9)        // Normal User = Blue (the same in every theme)

            else ->
                Color(0xFF3984D9)
        }
    }

    // Live role map for room member colors.
    // Admin = Yellow, Staff = Neon Green, normal users = default blue.
    // All four maps START from the app-wide RoomProfileCache, so switching to
    // another room (slide / tab) shows everyone's real colour at once instead
    // of flashing the default blue until this room re-loads the profiles.
    // 💾 everyone's last known colour from the phone (before the maps below start from the cache)
    RoomProfileCache.ensureLoaded(androidx.compose.ui.platform.LocalContext.current.applicationContext)
    val profileCacheContext = androidx.compose.ui.platform.LocalContext.current.applicationContext
    var roomUserRoles by remember { mutableStateOf<Map<String, String>>(RoomProfileCache.roles.toMap()) }
    // Live map of username -> active Color Shop color (only while that
    // color is both toggled on AND not expired) — checked BEFORE the role
    // color below, so a purchased/approved color always wins over the
    // sender's plain role color, matching "Toggle each color on/off. When
    // OFF, your role color (mod/user) shows." from the shop's own copy.
    var roomUserShopColors by remember { mutableStateOf<Map<String, Color>>(RoomProfileCache.shopColors.toMap()) }
    // Lucky User (Bangladesh room): username -> luckyUntil millis. While
    // luckyUntil is in the future the name shows pink, above every other colour.
    var roomUserLuckyUntil by remember { mutableStateOf<Map<String, Long>>(RoomProfileCache.luckyUntil.toMap()) }
    // Same name colour the chat line uses — so a reply quote / reply bar shows
    // the person in their own colour (green, red, shop colour…), not a random one.
    // 🎨 Private room names (like the web): Owner dark amber, Super Mod darker yellow, Mod yellow.
    // Null for everyone else (and in public rooms).
    fun privateRoomRoleColorOf(key: String): Color? {
        if (!roomIsUserRoom) return null
        return when {
            roomOwnerName.isNotBlank() && key == roomOwnerName.trim().lowercase(Locale.getDefault()) -> Color(0xFFB45309)
            key in roomSuperMods -> Color(0xFFD49B00)
            key in roomModerators -> Color(0xFFFFBF00)
            else -> null
        }
    }
    // 🍀 Lucky pink is only for the person's own lucky lines (see luckyPinkAt); quotes, reply bars and
    // other name colours keep the person's own colour, so an old line is never shown pink.
    fun chatNameColorOf(name: String, ignoreLucky: Boolean = true): Color {
        val key = name.trim().lowercase(Locale.getDefault())
        val role = roomUserRoles[key].orEmpty()
        val privateColor = privateRoomRoleColorOf(key)
        return when {
            !ignoreLucky && (roomUserLuckyUntil[key] ?: 0L) > System.currentTimeMillis() -> luckyColorFor(key)
            privateColor != null -> privateColor
            isMainFounderName(name) ||
                    role in setOf("owner", "ceo", "executive", "executive_board") ->
                roomUserShopColors[key] ?: roomRoleColor("user")
            role in setOf("admin", "administrator", "superadmin", "staff", "mentor", "merchant", "country_representative", "countryrep", "country_rep") ->
                roomRoleColor(role)
            else -> roomUserShopColors[key] ?: roomRoleColor(role)
        }
    }
    // Live map of username -> every Color Shop badge currently switched on
    // (not just the single one used for text color) — a user who owns and
    // has activated more than one color shows all of their badges together
    // on room enter/left, independent of which color is driving text color.
    var roomUserShopBadges by remember { mutableStateOf<Map<String, List<String>>>(RoomProfileCache.shopBadges.toMap()) }
    // migwith's uploaded badge images (Share Permissions → Badge Images),
    // roleKey -> image URL. Used to swap a badge's plain emoji for its
    // custom picture wherever a badge renders as text (room enter/left).
    val badgeImageUrls = rememberBadgeImageUrls(appDb)
    // 📏 one badge size everywhere (miglife: "সব যায়গায় সমান"): every badge in a chat
    // line sits in a 22.dp box (+ a small gap each side), whatever the text size
    val g3BoxH = with(androidx.compose.ui.platform.LocalDensity.current) { G3_BADGE_SIZE.toSp() }
    val g3BoxW = with(androidx.compose.ui.platform.LocalDensity.current) { (G3_BADGE_SIZE + 3.dp).toSp() }
    // Same idea for the level-tier badge (Share Permissions → Level
    // Badges), tier name -> image URL.
    val levelBadgeImageUrls = rememberLevelBadgeImageUrls(appDb)

    // Roles, Color Shop colors and badges are looked up ONLY for the people who matter
    // on this screen (the room's members and the senders of the messages shown),
    // a few at a time. This replaces a live listener on the whole users collection,
    // which kept every phone receiving every user's updates all day (battery and
    // Firestore read cost) and only covered the first 500 users.
    val fetchedProfileNames = remember { mutableSetOf<String>() }
    // when each name was last looked up, and the Lucky Users already re-checked
    val profileFetchedAt = remember { HashMap<String, Long>() }
    val luckyRechecked = remember { mutableSetOf<String>() }
    val profileScope = rememberCoroutineScope()
    var profileRefreshTick by remember { mutableIntStateOf(0) }

    // Refresh everyone once in a while so a new role or color shows up without
    // reopening the room.
    LaunchedEffect(appInForeground) {
        if (!appInForeground) return@LaunchedEffect
        while (true) {
            delay(300_000L)
            fetchedProfileNames.clear()
            profileRefreshTick++
        }
    }

    // One person's role / Color Shop colour / badges / Lucky time, from their users doc
    // (used by the lookups below and by the live watch on the room's members).
    fun applyProfileDoc(
        doc: com.google.firebase.firestore.DocumentSnapshot,
        now: Long,
        roles: MutableMap<String, String>,
        shopColorMap: MutableMap<String, Color>,
        shopBadgeMap: MutableMap<String, List<String>>,
        luckyMap: MutableMap<String, Long>
    ) {
        val name = doc.getString("username")?.trim().orEmpty()
        if (name.isNotBlank()) {
            val key = name.lowercase(Locale.getDefault())
            roles[key] = (
                    doc.getString("membershipRole")
                        ?: doc.getString("memberType")
                        ?: doc.getString("role")
                        ?: "user"
                    )
                .trim()
                .lowercase(Locale.getDefault())
                .replace('-', '_')
                .replace(' ', '_')

            @Suppress("UNCHECKED_CAST")
            val ownedColors = doc.get("ownedColors") as? Map<String, Map<String, Any?>>
            shopBadgeMap[key] = roleBadgesForDoc(doc) + activeShopBadges(ownedColors)
            val luckyUntil = (doc.get("luckyUntil") as? Number)?.toLong() ?: 0L
            if (luckyUntil > now) luckyMap[key] = luckyUntil else luckyMap.remove(key)
            // 🍀 Lucky User: pink only for a Female profile. No gender saved = the profile's
            // default "Male", so orange too (an empty gender used to turn men pink).
            val luckyGender = doc.getString("gender").orEmpty().trim().lowercase(Locale.getDefault())
            if (luckyGender !in setOf("female", "f", "woman", "girl", "মহিলা", "নারী")) LuckyMaleNames.add(key) else LuckyMaleNames.remove(key)

            shopColorMap.remove(key)
            val activeColorId = doc.getString("activeColorId")
            if (!activeColorId.isNullOrBlank()) {
                val entry = ownedColors?.get(activeColorId)
                val active = entry?.get("active") as? Boolean ?: false
                val expiresAt = (entry?.get("expiresAt") as? Number)?.toLong() ?: 0L
                if (active && expiresAt > now) {
                    COLOR_SHOP_CATALOG.find { it.id == activeColorId }?.let { color ->
                        shopColorMap[key] = color.textColor
                    }
                }
            }
            // ⚽ Supporter Colours: the team badge (entered / left lines,
            // the people list, the profile).
            val supporterTeam = activeSupporterTeam(
                doc.getString("supporterTeam"),
                (doc.get("supporterUntil") as? Number)?.toLong() ?: 0L
            )
            if (supporterTeam != null) {
                // (no longer colours the name in chat — the team shows as a
                // badge on "has entered / has left" and the people list)
                RoomProfileCache.supporters[key] = supporterTeam
            } else {
                RoomProfileCache.supporters.remove(key)
            }
        }
    }

    LaunchedEffect(chatMessages.size, roomUsernames, profileRefreshTick) {
        val wanted = LinkedHashMap<String, String>() // lowercase -> as written
        roomUsernames.forEach { wanted[it.lowercase(Locale.getDefault())] = it }
        chatMessages.forEach { line ->
            val sender = line.substringBefore(":", "").trim()
            if (sender.isNotBlank() && sender.length <= 30) {
                wanted.putIfAbsent(sender.lowercase(Locale.getDefault()), sender)
            }
            // "Bangladesh: imran [25] has entered." — imran too (their team badge)
            if (line.endsWith(" has entered.") || line.endsWith(" has left.")) {
                val who = line.substringAfter(": ", "").substringBefore(" ").trim()
                if (who.isNotBlank() && who.length <= 30) {
                    wanted.putIfAbsent(who.lowercase(Locale.getDefault()), who)
                }
            }
        }
        // BUG FIX (miglife: "anima became Lucky User but stayed blue", "king's
        // Style Studio colour didn't show"): names were looked up once and then
        // only every 5 minutes. Now:
        //  • a new 🍀 Lucky User is looked up again at once (and once more 5 s
        //    later, in case the pink time was written a moment after the line);
        //  • someone who talks is looked up again if it's been over a minute —
        //    so a new colour / role shows on their next message.
        val nowMs = System.currentTimeMillis()
        LuckyAnnounceIndex.of(chatMessages).keys.forEach { k ->
            if (luckyRechecked.add(k)) {
                fetchedProfileNames.remove(k)
                profileScope.launch { delay(5_000L); fetchedProfileNames.remove(k); profileRefreshTick++ }
            }
        }
        chatMessages.takeLast(6).forEach { line ->
            val k = line.substringBefore(":", "").trim().lowercase(Locale.getDefault())
            if (k.isNotBlank() && k.length <= 30 && nowMs - (profileFetchedAt[k] ?: nowMs) > 60_000L) fetchedProfileNames.remove(k)
        }
        val missing = wanted.filterKeys { it !in fetchedProfileNames }.values.take(200).toList()
        if (missing.isEmpty()) return@LaunchedEffect

        val roles = roomUserRoles.toMutableMap()
        val shopColorMap = roomUserShopColors.toMutableMap()
        val shopBadgeMap = roomUserShopBadges.toMutableMap()
        val luckyMap = roomUserLuckyUntil.toMutableMap()
        missing.chunked(10).forEach { chunk ->
            val snap = runCatching {
                appDb.collection("profiles").whereIn("username", chunk).get().awaitTask()
            }.getOrNull() ?: return@forEach // not marked as fetched, so it is retried later
            val now = System.currentTimeMillis()
            snap.documents.forEach { doc -> applyProfileDoc(doc, now, roles, shopColorMap, shopBadgeMap, luckyMap) }
            val chunkKeys = chunk.map { it.lowercase(Locale.getDefault()) }
            fetchedProfileNames.addAll(chunkKeys)
            chunkKeys.forEach { profileFetchedAt[it] = System.currentTimeMillis() }
            // Share with every other room (see RoomProfileCache).
            chunkKeys.forEach { k ->
                roles[k]?.let { RoomProfileCache.roles[k] = it }
                shopColorMap[k]?.let { RoomProfileCache.shopColors[k] = it } ?: RoomProfileCache.shopColors.remove(k)
                shopBadgeMap[k]?.let { RoomProfileCache.shopBadges[k] = it }
                luckyMap[k]?.let { RoomProfileCache.luckyUntil[k] = it } ?: RoomProfileCache.luckyUntil.remove(k)
            }
            roomUserRoles = roles.toMap()
            roomUserShopColors = shopColorMap.toMap()
            roomUserShopBadges = shopBadgeMap.toMap()
            roomUserLuckyUntil = luckyMap.toMap()
            // 💾 remembered on the phone for the next time the app opens
            RoomProfileCache.save(profileCacheContext, chunkKeys)
        }
    }

    // Tracks whether this room session has received a new message.
    // Declared before the listener because the listener uses it.

    // Shared room chat/bet feed: every user sees the same messages.
    // Official-room idle welcome is local-only: it is shown when entering
    // the room while the bot is stopped, and is never written to Firestore.
    var showIdleBotWelcome by session::showIdleBotWelcome
    val idleBotWelcome = "👻 Luxury Bot: Luxury Bot is here! Type !start to begin. Min: 100 | Max: 12000 coins"

    LaunchedEffect(showIdleBotWelcome) {
        if (showIdleBotWelcome && !chatMessages.contains(idleBotWelcome)) {
            chatMessages = listOf(idleBotWelcome) + chatMessages
            chatMessageTimes = listOf(
                formatChatTimeLabel(Date(roomEntryAt))
            ) + chatMessageTimes
            chatMessageTypes = listOf("bot_welcome") + chatMessageTypes
        }
    }

    // 🔒 The server lets only people IN the room read its chat. Opening a room,
    // the chat listener can start a moment before my presence spot is written —
    // then it is refused; try again shortly (a refused listener never resumes).
    var chatListenerRetry by remember(roomName) { mutableStateOf(0) }
    DisposableEffect(roomName, roomEntryServerTimestamp, chatListenerRetry) {
        if (roomName == "👻 Luxury Bot Official") {
            roomGameRef.get().addOnSuccessListener { doc ->
                val running = doc.getBoolean("botRunning") ?: false
                val phaseNow = doc.getString("phase") ?: "IDLE"
                val controller = doc.getString("controllerUid")
                val controllerSeen = controller?.let { roomUserLastSeen[it] }
                val controllerLive = controller != null &&
                        (controller == currentUid ||
                                (
                                        previousRoomUsers.containsKey(controller) &&
                                                (
                                                        controllerSeen == null ||
                                                                controllerSeen >= System.currentTimeMillis() - 60_000L
                                                        )
                                        )
                                )
                showIdleBotWelcome = !(running && phaseNow != "IDLE" && controllerLive)
            }.addOnFailureListener {
                showIdleBotWelcome = false
            }
        } else {
            showIdleBotWelcome = false
        }

        // The session timestamp is created only once for this open tab.
        // Switching tabs does not create a new room entry or reload old messages.
        if (roomEntryAt == 0L) {
            roomEntryAt = System.currentTimeMillis()
            chatMessages = emptyList()
            chatMessageTimes = emptyList()
            chatMessageColors = emptyList()
            chatMessageTypes = emptyList()

            // Messages are stamped with FieldValue.serverTimestamp(), so the
            // "only show messages sent after I joined" boundary must also come
            // from the Firestore SERVER clock — not this device's clock. If a
            // phone's clock runs even slightly ahead of the server, comparing
            // against a device-clock boundary silently excludes every
            // genuinely new message (their own included), because the real
            // server-stamped time is always a little behind the inflated
            // boundary. Writing a marker with serverTimestamp() and reading
            // its resolved value back gives an accurate, clock-skew-proof
            // boundary instead.
            val markerRef = appDb.collection("room_presence")
                .document(roomName)
                .collection("users")
                .document(currentUid ?: username)

            fun startFreshEntryMarker() {
                markerRef.set(
                    mapOf("entryMarker" to FieldValue.serverTimestamp()),
                    com.google.firebase.firestore.SetOptions.merge()
                ).addOnSuccessListener {
                    markerRef.get(com.google.firebase.firestore.Source.SERVER)
                        .addOnSuccessListener { doc ->
                            // The read can succeed while the field is absent (the
                            // doc was overwritten between the write and this read).
                            // Never leave the boundary null in that case: a null
                            // boundary makes the listener fall back to showing only
                            // pending local writes, so the user's own message
                            // vanishes the moment the server acknowledges it.
                            roomEntryServerTimestamp = doc.getTimestamp("entryMarker")
                                ?: com.google.firebase.Timestamp(
                                    roomEntryAt / 1000,
                                    ((roomEntryAt % 1000) * 1_000_000).toInt()
                                )
                        }
                        .addOnFailureListener {
                            // Offline or the read failed — fall back to the device
                            // clock rather than never showing any messages at all.
                            roomEntryServerTimestamp = com.google.firebase.Timestamp(
                                roomEntryAt / 1000,
                                ((roomEntryAt % 1000) * 1_000_000).toInt()
                            )
                        }
                }.addOnFailureListener {
                    roomEntryServerTimestamp = com.google.firebase.Timestamp(
                        roomEntryAt / 1000,
                        ((roomEntryAt % 1000) * 1_000_000).toInt()
                    )
                }
            }

            // NO MISSED MESSAGES AFTER ANDROID KILLS THE APP: if the screen went
            // off and Android closed the app, this room tab is rebuilt from
            // scratch and used to start a brand-new "show messages after now"
            // boundary — everything said while the phone was off was never shown.
            // If this person never actually left (their presence doc for the SAME
            // visit is still here and not stale), keep the ORIGINAL boundary from
            // when this visit began, so the chat shows everything since then
            // (up to the usual last 200 messages). A real leave deletes the
            // presence doc, so a genuine new visit still starts fresh.
            val savedVisitId = roomResumePrefs.getString("visit_${currentUid}_$roomName", null)
            val savedEntryMillis = roomResumePrefs.getLong("entry_${currentUid}_$roomName", 0L)
            if (currentUid == null || savedVisitId.isNullOrBlank() || savedEntryMillis <= 0L) {
                startFreshEntryMarker()
            } else {
                // BUG FIX (after minimize the room opened EMPTY — even messages
                // sent while away were missing, though the tab was lit): right
                // after Android restarts the app the network is often not ready
                // yet, this ONE server read failed, and a failure meant "start
                // fresh" = hide everything said before now. Now it is retried,
                // and if the server still can't be reached a recent saved visit
                // is resumed instead of being thrown away. The visit also counts
                // as the same one when the doc still holds this visit's own
                // entryMarker (the visitId can be rewritten by a heartbeat).
                fun restoreSaved() {
                    roomEntryServerTimestamp = com.google.firebase.Timestamp(
                        savedEntryMillis / 1000,
                        ((savedEntryMillis % 1000) * 1_000_000).toInt()
                    )
                }
                fun checkResume(attempt: Int) {
                    markerRef.get(com.google.firebase.firestore.Source.SERVER)
                        .addOnSuccessListener { doc ->
                            val lastSeen = doc.getTimestamp("lastSeen", com.google.firebase.firestore.DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)?.toDate()?.time
                            val parkedUntil = doc.getLong("parkedUntil") ?: 0L
                            val markerMillis = doc.getTimestamp("entryMarker")?.toDate()?.time
                            val sameVisit = doc.getString("visitId") == savedVisitId ||
                                    (markerMillis != null && kotlin.math.abs(markerMillis - savedEntryMillis) < 1_000L)
                            val stillHere = doc.exists() && sameVisit &&
                                    ((lastSeen != null && lastSeen >= System.currentTimeMillis() - RoomPresenceStaleCutoffMs) ||
                                            parkedUntil > System.currentTimeMillis())
                            if (stillHere) restoreSaved() else startFreshEntryMarker()
                        }
                        .addOnFailureListener {
                            if (attempt < 4) {
                                android.os.Handler(android.os.Looper.getMainLooper())
                                    .postDelayed({ checkResume(attempt + 1) }, 1_500L * (attempt + 1))
                            } else if (System.currentTimeMillis() - savedEntryMillis < RoomPresenceStaleCutoffMs) {
                                restoreSaved()
                            } else {
                                startFreshEntryMarker()
                            }
                        }
                }
                checkResume(0)
            }
        }
        // REAL-TIME SHARED ROOM CHAT:
        // All users in the same room listen to the same messages collection,
        // but each fresh room session only restores messages created after
        // that session's server-side entry marker.
        // PERFORMANCE FIX: this listener had NO limit — it synced, re-sorted,
        // and re-filtered the room's ENTIRE message history (potentially
        // thousands of docs in an old/active room) on every single new
        // message from anyone. That cost only grows over a room's lifetime,
        // which is exactly the "gets janky the longer you're in a room /
        // slow to open / messages lag" pattern. orderBy + limitToLast bounds
        // it to a fixed recent window instead — Firestore applies a local
        // estimate for FieldValue.serverTimestamp() ordering even before the
        // server round-trip resolves it, so a just-sent pending message is
        // still ordered (and kept in the last-N window) correctly.
        // (one handler for the room's messages, so the 🧪 review lines below can
        // re-use the last room snapshot when they change)
        // 💬 2026-12-01 (step 2b): the room's lines come from roomChatListen
        // (LivePresence.kt) — the server's live feed when it's on, else Firestore.
        var lastRoomSnap: LiveSnap? = null
        var reviewDocsNow: List<LiveDocLike> = emptyList()
        fun handleRoomSnap(snapshot: LiveSnap?, error: com.google.firebase.firestore.FirebaseFirestoreException?) {
                if (error != null) {
                    android.util.Log.e("MIG_CHAT", "Room chat listener failed: ${error.message}", error)
                    if (error.code == com.google.firebase.firestore.FirebaseFirestoreException.Code.PERMISSION_DENIED &&
                        chatListenerRetry < 40
                    ) {
                        android.os.Handler(android.os.Looper.getMainLooper())
                            .postDelayed({ chatListenerRetry += 1 }, 1_500L)
                    }
                    return
                }
                // Coming BACK to this room (from another room tab, or after
                // minimizing the app) re-attaches this listener, and Firestore
                // first answers from the phone's local cache — often an older,
                // incomplete copy of the room — before the fresh server copy
                // arrives a moment later. Rebuilding the chat from that stale
                // copy is what made the chat jump up to old rounds and bet lines
                // vanish and come back. While the chat already has messages,
                // wait for the server copy instead (your own just-sent messages,
                // which are pending writes, still show instantly — even offline).
                // FIX (tab lights up but the new message shows seconds later):
                // skipping EVERY cached copy meant waiting for the full
                // 200-message server download each time you came back. Now a
                // cached copy is used straight away when it already holds
                // messages newer than what's on screen — the tab-headlight
                // listener in MainActivity keeps each open room's recent
                // messages in the cache, so that copy is up to date. Only an
                // older / same cached copy is still skipped.
                if (snapshot != null &&
                    snapshot.isFromCache &&
                    !snapshot.hasPendingWrites &&
                    chatMessages.isNotEmpty()
                ) {
                    val cachedNewest = snapshot.documents.maxOfOrNull { safeCreatedAtMillis(it, 0L) } ?: 0L
                    if (cachedNewest <= session.roomNewestMessageMillis) return
                }
                // 🧪 a Play review account's lines (room_review_messages) join in —
                // only for miGlife and that review account (ReviewMode.kt)
                val docs = (snapshot?.documents.orEmpty() + reviewDocsNow)
                    .sortedWith(compareBy<LiveDocLike> {
                        safeCreatedAtMillis(it, Long.MAX_VALUE)
                    })

                val newestMessageMillis = docs.maxOfOrNull { safeCreatedAtMillis(it, 0L) } ?: 0L
                if (newestMessageMillis > session.roomNewestMessageMillis) {
                    session.roomNewestMessageMillis = newestMessageMillis
                }

                // Latest "has left" notice per person (other people only). Used to
                // take a person out of "Currently in this room" right away.
                val leftAtNow = mutableMapOf<String, Long>()
                val enteredAtNow = mutableMapOf<String, Long>()
                var chatTimesChanged = false
                docs.forEach { leaveDoc ->
                    val t = leaveDoc.getString("type")
                    if (t != "room_leave" && t != "room_entry") {
                        // an ordinary message: remember when its sender last talked
                        val who = leaveDoc.getString("senderUid").orEmpty()
                        val at = safeCreatedAtMillis(leaveDoc, 0L)
                        if (who.isNotBlank() && at > (roomLastChatAt[who] ?: 0L)) {
                            roomLastChatAt[who] = at
                            chatTimesChanged = true
                        }
                    }
                    if (t == "room_leave" || t == "room_entry") {
                        val whoUid = leaveDoc.getString("senderUid").orEmpty()
                        val atMillis = safeCreatedAtMillis(leaveDoc, 0L)
                        if (whoUid.isNotBlank() && whoUid != currentUid && atMillis > 0L) {
                            if (t == "room_leave") leftAtNow[whoUid] = maxOf(leftAtNow[whoUid] ?: 0L, atMillis)
                            else enteredAtNow[whoUid] = maxOf(enteredAtNow[whoUid] ?: 0L, atMillis)
                        }
                    }
                }
                if (leftAtNow != roomLeftAt || enteredAtNow != roomEnteredAt || (chatTimesChanged && roomLeftAt.isNotEmpty())) {
                    roomLeftAt = leftAtNow.toMap()
                    roomEnteredAt = enteredAtNow.toMap()
                    recomputeRoomUsers()
                }

                // Only messages created after this room entry are restored.
                // A user must never see their own room-entry notice, and
                // messages from a blocked user are hidden from their chat.
                // IMPORTANT: a room is a fresh chat session after a real Leave
                // or a fresh login. Never restore messages that existed before
                // this user entered the room. Switching between already-open
                // room tabs keeps the same RoomSession and therefore keeps the
                // current session's messages.
                val entryMillis = roomEntryServerTimestamp?.toDate()?.time

                // IMPORTANT:
                // Firestore local writes can arrive in the snapshot with
                // hasPendingWrites=true before serverTimestamp() is resolved.
                // If we filtered only by createdAt at that moment, the user's
                // newly typed message could disappear from the UI until another
                // snapshot happened. Keep pending local writes visible.
                //
                // Once the server entry marker is ready, persisted messages are
                // restricted to messages created after this fresh room session.
                // This gives us BOTH requirements:
                //   1) old room text is not restored after Leave/Login;
                //   2) newly sent text appears immediately and stays visible.
                val sessionDocs = if (entryMillis != null) {
                    docs.filter { doc ->
                        val serverCreated = safeCreatedAtMillis(doc, Long.MIN_VALUE)
                        val senderUid = doc.getString("senderUid").orEmpty()
                        val clientCreated = (doc.getLong("clientCreatedAt") ?: Long.MIN_VALUE)

                        // Normal case: Firestore server time proves the message
                        // was created after this room session began.
                        val createdAfterEntry = serverCreated > entryMillis

                        // Fast-send case: this user's message was created locally
                        // after entering, but its serverTimestamp can resolve
                        // slightly before/after the entry marker. The client time
                        // is safe here because both values come from this same
                        // device and this is restricted to the current user.
                        val ownNewMessage =
                            senderUid == currentUid &&
                                    clientCreated > roomEntryAt

                        doc.hasPendingWrites ||
                                createdAfterEntry ||
                                ownNewMessage
                    }
                } else {
                    // Marker is still resolving: show local pending writes so a
                    // message sent immediately after entering never disappears.
                    docs.filter { it.hasPendingWrites }
                }

                val visibleDocs = sessionDocs.filter { clearedDoc ->
                    session.roomClearedAt <= 0L ||
                            safeCreatedAtMillis(clearedDoc, Long.MAX_VALUE) > session.roomClearedAt
                }.filterNot { doc ->
                    val type = doc.getString("type")
                    val isOwnEntryNotice = (type == "room_entry" || type == "room_leave") &&
                            doc.getString("senderUid") == currentUid
                    val sender = doc.getString("sender").orEmpty()
                    val isFromBlockedUser = sender.isNotBlank() &&
                            (blockedUsernames.any { it.equals(sender, ignoreCase = true) } || roomBlocks.blockedMe(sender))
                    // Hidden in every game: the bots' "🔒 Provably fair … Tap the
                    // lock" and "🔒 … seed revealed — tap the 🔒 …" lines
                    // (also old ones already in the chat).
                    val botText = doc.getString("text").orEmpty()
                    val isSeedNotice = botText.contains("🔒") && (
                        botText.contains("Provably fair", ignoreCase = true) ||
                            botText.contains("seed revealed", ignoreCase = true)
                        )
                    isOwnEntryNotice || isFromBlockedUser || isSeedNotice
                }.let { ordered ->
                    // Safety net: never show the same person "has left" (or "has
                    // entered") twice in a row. A second identical line for one
                    // departure can still come from an older app version on the
                    // other phone. A copy comes within 10 minutes of the first; a
                    // later "has left" is a new departure (the person was put back
                    // quietly in between) and shows, like the web.
                    val lastPresenceType = mutableMapOf<String, Pair<String, Long>>()
                    ordered.filter { doc ->
                        val type = doc.getString("type")
                        if (type != "room_entry" && type != "room_leave") return@filter true
                        // Keyed by username first: a leave notice written by an
                        // older app version may lack senderUid, and the same
                        // departure must still count as the same person.
                        val who = doc.getString("sender").orEmpty().trim().lowercase(Locale.getDefault())
                            .ifBlank { doc.getString("senderUid").orEmpty() }
                        if (who.isBlank()) return@filter true
                        val at = safeCreatedAtMillis(doc.get("createdAt"), 0L)
                        val prev = lastPresenceType[who]
                        val keep = prev == null || prev.first != type || at - prev.second > 10 * 60_000L
                        lastPresenceType[who] = type.orEmpty() to at
                        keep
                    }
                }

                // Set this immediately after computing visibleDocs, not at the
                // end of the callback — if anything further down this callback
                // ever throws (a malformed field on one message doc, etc.), the
                // scroll-enabling flag must already be correct so a single bad
                // document can't silently disable auto-scroll for the session.
                session.hasReceivedNewRoomMessage = visibleDocs.isNotEmpty()

                // Filter out blank-text docs FIRST, then derive every parallel
                // list (text/time/color/imageUrl) from that same filtered set,
                // so all four lists stay index-aligned with each other.
                val nonBlankDocs = visibleDocs.filter {
                    it.getString("text")?.trim().orEmpty().isNotBlank()
                }

                // Luxury Bot bet writes are accepted immediately by the server.
                // Keep every accepted bet document, but only include released
                // bet IDs in the visible feed. This is intentionally client-side
                // display throttling; it does NOT reject, merge, or overwrite bets.
                val luxuryBetDocsNow = if (roomName == "👻 Luxury Bot Official") {
                    nonBlankDocs.filter { doc ->
                        val text = doc.getString("text")?.trim().orEmpty()
                        isLuxuryBotBettingMessage(text)
                    }.associateBy { it.id }
                } else {
                    emptyMap()
                }
                if (roomName == "👻 Luxury Bot Official") {
                    // Keep the union of accepted bets seen during this room
                    // session. Do not drop queued bets merely because more than
                    // 200 newer room messages arrive; otherwise a burst of 100+
                    // manual bets could disappear from the display queue.
                    session.luxuryBetDocs = session.luxuryBetDocs + luxuryBetDocsNow
                    // No bet "replay" when the room is (re)opened: other people's
                    // bets that were placed BEFORE this room tab opened (e.g. while
                    // the phone was off) are shown all at once, not dripped into
                    // the chat one per second like live bets. Only bets placed
                    // while you're watching go through the 1-per-second pacing.
                    // FIX (bets vanishing / reloading one by one): other people's
                    // bets are no longer dripped into the chat one per second.
                    // That queue fell behind whenever people bet faster than
                    // 1/sec, and the chat was rebuilt from two different sources
                    // (the queue appending lines by itself + the Firestore
                    // listener), so lines kept disappearing and re-appearing.
                    // Now every bet shows as soon as Firestore delivers it, from
                    // one source only. Your OWN bets still go through the fast
                    // (100 ms) path below, which also updates your bet box.
                    val backlogBetIds = luxuryBetDocsNow.filter { (id, betDoc) ->
                        id !in session.luxuryReleasedBetIds &&
                                betDoc.getString("senderUid") != currentUid
                    }.keys
                    if (backlogBetIds.isNotEmpty()) {
                        session.luxuryReleasedBetIds = session.luxuryReleasedBetIds + backlogBetIds
                    }
                } else {
                    session.luxuryBetDocs = emptyMap()
                    session.luxuryReleasedBetIds = emptySet()
                }

                val displayDocs = if (roomName == "👻 Luxury Bot Official") {
                    nonBlankDocs.filter { doc ->
                        !isLuxuryBotBettingMessage(doc.getString("text")?.trim().orEmpty()) ||
                                doc.id in session.luxuryReleasedBetIds
                    }
                } else {
                    nonBlankDocs
                }

                val currentMessages = displayDocs.map { doc ->
                    val rawText = doc.getString("text")?.trim().orEmpty()
                    val type = doc.getString("type")
                    when (type) {
                        "room_entry" -> {
                            if (rawText.contains(":") && rawText.endsWith(" has entered.")) {
                                rawText
                            } else {
                                "$roomName: $rawText"
                            }
                        }
                        "room_leave" -> {
                            if (rawText.contains(":") && rawText.endsWith(" has left.")) {
                                rawText
                            } else {
                                "$roomName: $rawText"
                            }
                        }
                        // 🛡 kick / ban / mute / lock / silence: "RoomName : …" like mig33
                        "moderation" -> "$roomName : $rawText"
                        else -> rawText
                    }.let { if (doc.path.startsWith("room_review_messages/")) "$it 🧪" else it }
                        .let { line ->
                            // 🚫 a reply to someone I blocked: the quote ("↩ name: text") is taken
                            // off, so their name and words never show (miglife, 2026-11)
                            if (!line.contains("↩ ") || blockedUsernames.isEmpty()) line
                            else {
                                val q = Regex("^([^\\n:]{1,40}): ↩ ([^\\n:]{1,40}): [^\\n]*\\n").find(line)
                                if (q != null && blockedUsernames.any { it.equals(q.groupValues[2].trim(), ignoreCase = true) })
                                    "${q.groupValues[1]}: " + line.substring(q.value.length)
                                else line
                            }
                        }
                }
                val currentTimes = displayDocs.map { doc ->
                    val millis = safeCreatedAtMillis(doc, System.currentTimeMillis())
                    formatChatTimeLabel(Date(millis))
                }
                val currentColors = displayDocs.map { doc ->
                    when (doc.getString("moderationColor")) {
                        "red" -> Color.Red
                        "green" -> Color(0xFF008000)
                        "teal" -> themed(0xFF00A6A6)
                        else -> null
                    }
                }
                val currentTypes = displayDocs.map { doc ->
                    doc.getString("type")?.trim().orEmpty().ifBlank { "chat" }
                }
                val currentImageUrls = displayDocs.map { doc ->
                    doc.getString("imageUrl")?.trim()?.ifBlank { null }
                }
                val currentAudioUrls = displayDocs.map { doc ->
                    doc.getString("audioUrl")?.trim()?.ifBlank { null }
                }
                val currentGiftNames = displayDocs.map { doc ->
                    doc.getString("giftName")?.trim()?.ifBlank { null }
                }
                val currentIds = displayDocs.map { it.id }
                displayDocs.forEach { d -> chatCreatedMs[d.id] = safeCreatedAtMillis(d, System.currentTimeMillis()) }
                displayDocs.forEach { d -> d.getString("caption")?.trim()?.takeIf { it.isNotEmpty() }?.let { chatCaptions[d.id] = it } }
                displayDocs.forEach { d -> d.getString("videoUrl")?.trim()?.takeIf { it.startsWith("https://") }?.let { chatVideoUrls[d.id] = it } }
                displayDocs.forEach { d ->
                    if (d.getString("type") == "sound") {
                        val su = d.getString("soundUrl")?.trim().orEmpty()
                        if (su.startsWith("https://")) {
                            chatSoundUrls[d.id] = su
                            RoomSound.onRoomLine(roomMediaContext, d.id, su, chatCreatedMs[d.id] ?: 0L)
                        }
                    }
                }
                val currentReactions = displayDocs.map { doc ->
                    val resultMap = mutableMapOf<String, List<String>>()
                    val raw = doc.get("reactions")
                    if (raw is Map<*, *>) {
                        for (entry in raw.entries) {
                            val emoji = entry.key as? String
                            val uidsRaw = entry.value as? List<*>
                            if (emoji != null && uidsRaw != null) {
                                val uids = uidsRaw.filterIsInstance<String>()
                                if (uids.isNotEmpty()) {
                                    resultMap[emoji] = uids
                                }
                            }
                        }
                    }
                    resultMap.toMap()
                }

                chatMessages = if (showIdleBotWelcome) {
                    listOf(idleBotWelcome) + currentMessages
                } else {
                    currentMessages
                }
                chatMessageTimes = if (showIdleBotWelcome) {
                    listOf(formatChatTimeLabel(Date(roomEntryAt))) + currentTimes
                } else {
                    currentTimes
                }
                chatMessageColors = if (showIdleBotWelcome) {
                    listOf(null) + currentColors
                } else {
                    currentColors
                }
                chatMessageTypes = if (showIdleBotWelcome) {
                    listOf("bot_welcome") + currentTypes
                } else {
                    currentTypes
                }
                chatMessageImageUrls = if (showIdleBotWelcome) {
                    listOf(null) + currentImageUrls
                } else {
                    currentImageUrls
                }
                chatMessageAudioUrls = if (showIdleBotWelcome) {
                    listOf(null) + currentAudioUrls
                } else {
                    currentAudioUrls
                }
                chatMessageGiftNames = if (showIdleBotWelcome) {
                    listOf(null) + currentGiftNames
                } else {
                    currentGiftNames
                }
                chatMessageIds = if (showIdleBotWelcome) {
                    listOf("") + currentIds
                } else {
                    currentIds
                }
                chatMessageReactions = if (showIdleBotWelcome) {
                    listOf(emptyMap<String, List<String>>()) + currentReactions
                } else {
                    currentReactions
                }
        }
        val registration = roomChatListen(appDb, roomName) { snapshot, error ->
            if (error == null && snapshot != null) lastRoomSnap = snapshot
            handleRoomSnap(snapshot, error)
        }
        // 🧪 miGlife sees the Play review account's room lines here (marked 🧪);
        // nobody else does. The review account sees its own.
        val reviewRegistration = if (isMainFounderName(username) || ReviewMode.account) {
            appDb.collection("room_review_messages")
                .document(roomName)
                .collection("messages")
                .orderBy("createdAt", com.google.firebase.firestore.Query.Direction.ASCENDING)
                .limitToLast(60)
                .addSnapshotListener { s, e ->
                    if (e != null || s == null) return@addSnapshotListener
                    reviewDocsNow = s.documents.map { FsLiveDoc(it) }
                    lastRoomSnap?.let { handleRoomSnap(it, null) }
                }
        } else null

        onDispose {
            registration.remove()
            reviewRegistration?.remove()
        }
    }

    // 🧪 Play review account: its "has entered" goes to room_review_messages
    // (only miGlife sees it, marked 🧪) — once per room per app start
    LaunchedEffect(roomName) {
        var waited = 0
        while (!ReviewMode.account && waited < 10) { kotlinx.coroutines.delay(1000); waited++ }
        if (!ReviewMode.account || !ReviewMode.announcedRooms.add(roomName)) return@LaunchedEffect
        appDb.collection("room_review_messages").document(roomName).collection("messages").add(
            mapOf(
                "text" to formatPresenceLine(roomName, username, myLevelForPresence, listOf("") + myShopBadgesForPresence, entered = true),
                "sender" to username, "senderUid" to (currentUid ?: ""), "type" to "room_entry", "reviewOnly" to true,
                "createdAt" to FieldValue.serverTimestamp(), "clientCreatedAt" to System.currentTimeMillis()
            )
        )
        ReviewMode.log("room", roomName, "Entered the room")
    }

    // Do not create/write system chat messages when entering the room.
    // Historical messages remain in Firestore but are not loaded by the
    // room-entry chat listener.

    // Combines two things that MUST run in this exact order, in one
    // coroutine, to avoid a race between them:
    //   1. Check whether this uid already had a room_presence doc for this
    //      room BEFORE anything below touches it. Its mere existence means
    //      they never actually left (see BUG FIX note further down) — so
    //      this doubles as the "is this a genuine new entry?" check.
    //   2. Only then write/merge the presence doc (which, if step 1 ran
    //      after this instead of before, would make every entry look like
    //      a "resume" since the doc it's checking for would already exist).
    // BUG FIX ("Rejoin does nothing in the app"): autoLeftRoom is a key now —
    // Rejoin clears it, and this entry check has to run again for the new visit
    // (it didn't, so no spot and no "has entered", and the heartbeat put the
    // room straight back to "You are not in this room").
    LaunchedEffect(roomName, currentUid, isInvisibleInRoom, myPresenceStatusInRoom, myPresenceSettingsReady, autoLeftRoom) {
        if (currentUid == null || isInvisibleInRoom || !myPresenceSettingsReady || roomClosedElsewhere || removedFromRoom || autoLeftRoom) return@LaunchedEffect
        // 🔁 the auto leave may still be removing my old spot: wait for it first
        var waited = 0
        while (AutoLeaveInFlight.isPending(roomName) && waited < 15_000) { delay(200L); waited += 200 }
        val presenceRef = appDb.collection("room_presence")
            .document(roomName)
            .collection("users")
            .document(currentUid)

        // THE ACTUAL FIX for "'has entered' never shows again, even days
        // later": existence alone used to be enough to call this a
        // "resume". Staleness cleanup (below, and in the presence
        // snapshot listener) only runs as a SIDE EFFECT of some client
        // actively watching this room's presence collection — for a room
        // nobody else happened to be watching while this uid was away,
        // a leftover doc from the last real visit can sit there
        // untouched indefinitely, well past RoomPresenceStaleCutoffMs.
        // Reading it as "still here" then permanently suppresses "has
        // entered" for every future visit, no matter how much time has
        // passed. A doc whose lastSeen is already past the same cutoff
        // used everywhere else is not a real resume — it's forgotten
        // cruft from a session that never got to clean up after itself —
        // so it counts as "did not exist" here.
        var existingVisitId: String? = null
        // BUG FIX (false "has entered" for someone who never left): when the
        // app was rebuilt (Android closed it in the background, the gallery /
        // camera was opened, the phone was rotated …) and this ONE read failed
        // for a moment (weak network), the failure counted as "not in the room"
        // and a brand-new "has entered" was posted — without any "has left"
        // before it. Now the server is asked up to 5 times; if it still can't
        // be reached we assume the person is still here (no entry line) —
        // missing one entry line is better than a false one.
        var presenceCheck: Boolean? = null
        // The old visit that ended by inactivity (doc still here, but stale).
        var staleOldVisit: com.google.firebase.firestore.DocumentSnapshot? = null
        // This room was already open on THIS phone before (switching tabs,
        // Presence Status changed …) — not a new entry from here.
        val alreadyOpenHere = session.presenceVisitId != null || session.hasAnnouncedEntry
        for (attempt in 0 until 5) {
            val result = runCatching {
                val existing = presenceRef.get(com.google.firebase.firestore.Source.SERVER).awaitTask()
                existingVisitId = existing.getString("visitId")
                if (!existing.exists()) {
                    false
                } else {
                    val lastSeen = existing.getTimestamp("lastSeen", com.google.firebase.firestore.DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)?.toDate()?.time
                    val parkedUntil = existing.getLong("parkedUntil") ?: 0L
                    // server time, not this phone's clock (a phone running hours
                    // ahead used to post a false "has left" for its own last visit)
                    val stillHere = (lastSeen != null && lastSeen >= serverNowMs() - RoomPresenceStaleCutoffMs) ||
                            parkedUntil > serverNowMs()
                    // ONE PLACE PER ROOM: still listed here from ANOTHER phone /
                    // the web (not a /parked spot).
                    val otherDevice = existing.getString("deviceId").orEmpty()
                    val fromElsewhere = stillHere && otherDevice.isNotBlank() &&
                            otherDevice != myRoomDeviceId && parkedUntil <= serverNowMs()
                    if (fromElsewhere && alreadyOpenHere) {
                        // This phone was the OLD place: the other one took over.
                        roomClosedElsewhere = true
                        return@runCatching true
                    }
                    // This phone is the NEW place: the old one gets "has left"
                    // first (below), then this visit gets "has entered".
                    staleOldVisit = if (!stillHere || fromElsewhere) existing else null
                    stillHere && !fromElsewhere
                }
            }
            if (result.isSuccess) {
                presenceCheck = result.getOrNull()
                break
            }
            if (result.exceptionOrNull() is kotlinx.coroutines.CancellationException) {
                throw result.exceptionOrNull()!!
            }
            delay(1_500L * (attempt + 1))
        }
        if (roomClosedElsewhere) return@LaunchedEffect
        // BUG FIX ("has left" then the same person still chats): this effect runs
        // again on a Presence Status change or when the room page is rebuilt (tab
        // switch, coming back from the lobby). If my spot was already removed
        // (3 h away → the server posted "has left", kick, left elsewhere) it used
        // to write the spot back SILENTLY — no "has entered", since this visit was
        // already announced — so the next message showed right after "has left".
        // Now, like the heartbeat: I'm out of the room; to come back, open it again.
        if (presenceCheck == false && alreadyOpenHere && session.presenceConfirmed) {
            autoLeftRoom = true
            appendLocalChatMessage("$roomName : You have been auto left due to inactivity, kick or ban by other!")
            return@LaunchedEffect
        }
        val alreadyHadPresence = presenceCheck ?: true

        // BUG FIX ("inactive user আবার ঢুকলে আগের has left দেখায় না"): the
        // previous visit timed out (3 h without heartbeat) but nobody posted its
        // "has left" (nobody was watching the room, or the server missed it).
        // Close that old visit FIRST, so the chat reads "has left" → "has entered".
        staleOldVisit?.let { old ->
            val oldStatus = old.getString("presenceStatus")?.trim()?.uppercase(Locale.getDefault())
            val oldName = old.getString("username")?.trim().orEmpty().ifEmpty { username }
            val oldUid = currentUid
            if (!alreadyHadPresence && oldStatus != "INVISIBLE" && oldUid != null) {
                val oldBadges = listOf(old.getString("levelBadgeIcon").orEmpty()) +
                        ((old.get("shopBadges") as? List<*>)
                            ?.mapNotNull { it?.toString()?.trim()?.ifBlank { null } }
                            .orEmpty())
                runCatching {
                    postStaleRoomLeaveLineOnce(
                        appDb, roomName, oldName, oldUid, old.getLong("level") ?: 1L,
                        oldBadges, old.getString("visitId")
                    ).awaitTask()
                }
            }
            // The new visit must NOT reuse the timed-out visit's id, or its
            // later "has left" would land on (and be blocked by) the old line.
            existingVisitId = null
            session.presenceVisitId = null
        }

        val presenceData = mapOf(
            "uid" to currentUid,
            "username" to username,
            "activity" to currentActivity,
            "level" to myLevelForPresence,
            "levelBadgeIcon" to myBadgeIconForPresence,
            "shopBadges" to myShopBadgesForPresence,
            "presenceStatus" to myPresenceStatusInRoom,
            "lastSeen" to FieldValue.serverTimestamp(),
            "deviceId" to myRoomDeviceId,
            // A genuine new entry starts a new visit (→ its own "has left" doc
            // later). Resuming the same visit keeps the visitId it already had.
            "visitId" to (
                    existingVisitId?.takeIf { alreadyHadPresence && it.isNotBlank() }
                        ?: session.presenceVisitId
                        ?: newPresenceVisitId()
                    ).also {
                    session.presenceVisitId = it
                    roomResumePrefs.edit().putString("visit_${currentUid}_$roomName", it).apply()
                }
        )
        // MUST be a merge. This is the same document that holds the chat
        // session's "entryMarker" field, written by the room-chat effect a
        // few hundred lines above. A plain set() replaces the whole
        // document and silently deletes entryMarker, which leaves the chat
        // listener without a session boundary.
        presenceRef.set(presenceData, com.google.firebase.firestore.SetOptions.merge())
            .addOnSuccessListener { session.presenceConfirmed = true }
            .addOnFailureListener { e ->
                // 🐞 2026-12-05: this used to fail silently — no spot, and every line sent
                // then said "You are not in this room" with no reason. Now the room says why.
                val code = (e as? com.google.firebase.firestore.FirebaseFirestoreException)?.code
                if (code == com.google.firebase.firestore.FirebaseFirestoreException.Code.PERMISSION_DENIED) {
                    appendLocalChatMessage("Could not enter $roomName. If you were kicked, you can come back 30 minutes after the kick.")
                } else {
                    appendLocalChatMessage("Could not enter $roomName (${code?.name ?: e.javaClass.simpleName}). Please check your connection and tap Rejoin.")
                }
            }

        // BUG FIX ("has entered" sometimes never shown): this effect runs again
        // whenever the Presence Status changes (e.g. AWAY / BUSY arriving a
        // moment after entering). That second run found the presence doc the
        // FIRST run had just written and reported "already here" — and when the
        // entry notice was still waiting for the profile, it then never posted.
        // The answer is decided once per visit; later runs only refresh the doc.
        if (roomPresenceExistedBeforeThisSession == null) {
            roomPresenceExistedBeforeThisSession = alreadyHadPresence
        }
    }

    // Keep the previous live presence snapshot so we can detect a real leave.
    // This is independent of the chat-message listener.

    // Runs the delayed "is this person REALLY gone?" checks below.
    val leaveCheckScope = rememberCoroutineScope()

    // Real user list for the room.
    DisposableEffect(roomName) {
        // "Has left" is only INFERRED once a live server snapshot has been seen.
        // Cached snapshots (old data from a previous visit) and the first server
        // snapshot after (re)attaching would otherwise look like a wave of
        // people leaving right now.
        var presenceBaselineReady = false
        // 📡 2026-12-01: from the server's live feed when it's on (LivePresence.kt), else Firestore
        val registration = presenceListen(appDb, roomName) { snapshot ->
                val fromCache = snapshot.isFromCache
                // SERVER time, not this phone's clock: one phone whose clock ran
                // hours ahead thought everybody was stale, deleted their presence
                // and announced "has left" for people who were still chatting.
                val cutoff = serverNowMs() - RoomPresenceStaleCutoffMs
                val activeNames = mutableListOf<String>()
                val activeActivities = mutableMapOf<String, String>()
                val currentRoomUsers = mutableMapOf<String, String>()
                val currentRoomLastSeen = mutableMapOf<String, Long>()
                val currentRoomUserLevelBadge = mutableMapOf<String, Pair<Long, String>>()
                val currentRoomUserShopBadges = mutableMapOf<String, List<String>>()
                val currentRoomVisitIds = mutableMapOf<String, String>()
                val presenceRows = mutableListOf<PresenceRow>()

                snapshot?.documents.orEmpty().forEach { doc ->
                    val lastSeen = doc.getTimestamp("lastSeen", com.google.firebase.firestore.DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)?.toDate()?.time
                    val name = doc.getString("username")?.trim().orEmpty()
                    val activity = doc.getString("activity")?.trim().orEmpty()
                    val level = doc.getLong("level") ?: 1L
                    val badgeIcon = doc.getString("levelBadgeIcon").orEmpty()
                    val shopBadges = (doc.get("shopBadges") as? List<*>)
                        ?.mapNotNull { it?.toString()?.trim()?.ifBlank { null } }
                        .orEmpty()
                    val uid = doc.id
                    // PARK: a person who paid (/park <hours>) to keep their
                    // spot listed stays counted as present here regardless
                    // of how stale lastSeen is, until parkedUntil itself
                    // passes — the same rule detectStaleRoomPresence applies
                    // server-side, so this list and the server's own cleanup
                    // never disagree about who still counts as parked.
                    val parkedUntil = doc.getLong("parkedUntil") ?: 0L
                    val isParked = parkedUntil > serverNowMs()

                    // INVISIBLE PRESENCE STATUS: someone whose Presence Status
                    // page setting is "INVISIBLE" still gets a normal
                    // room_presence doc (unlike the separate login-time
                    // isInvisible flag, which skips writing one at all) so
                    // Staff/Admin/the Founder can still see them here —
                    // only an ordinary viewer's own list (this device's
                    // presenceRows/activeNames) leaves them out. The
                    // has-entered/has-left ANNOUNCEMENT is a different
                    // matter: it's one shared room_messages write seen by
                    // everyone, so there's no "admin sees it, others don't"
                    // version of that write — currentRoomUsers (which the
                    // leftUsers diff below is keyed on) excludes a hidden
                    // row unconditionally, so nobody's client ever announces
                    // this person entering or leaving, admins included.
                    val rowPresenceStatus = doc.getString("presenceStatus")?.trim()?.uppercase(Locale.getDefault())
                    val rowIsHiddenStatus = rowPresenceStatus == "INVISIBLE"
                    val includeInMyDisplay = !rowIsHiddenStatus || isAdminStaff

                    if (name.isNotEmpty() && (lastSeen == null || lastSeen >= cutoff || isParked)) {
                        if (includeInMyDisplay) {
                            activeNames.add(name)
                            activeActivities[name] = activity.ifBlank { "In Room" }
                            presenceRows.add(PresenceRow(uid, name, activity.ifBlank { "In Room" }, lastSeen))
                            currentRoomUserLevelBadge[uid] = level to badgeIcon
                            currentRoomUserShopBadges[uid] = shopBadges
                        }
                        if (!rowIsHiddenStatus) {
                            currentRoomUsers[uid] = name
                            doc.getString("visitId")?.takeIf { it.isNotBlank() }?.let { currentRoomVisitIds[uid] = it }
                            if (lastSeen != null) {
                                currentRoomLastSeen[uid] = lastSeen
                            }
                        }
                    }
                    // BUG FIX (false "has left" while the person was still chatting):
                    // every phone watching the room used to DELETE a presence spot it
                    // thought was 3 h old and post "has left". That check used this
                    // phone's clock until the server clock was measured (and for good
                    // if measuring failed) — one phone whose clock ran hours ahead
                    // threw everyone out. The server's detectStaleRoomPresence already
                    // does this every minute with the real server time, so phones now
                    // only hide a stale spot from the list and never delete it.
                }

                // Detect users who disappeared from Firestore presence.
                // The leaving user's own UID is ignored because that user is
                // already navigating away; only users who remain see the notice.
                //
                // IMPORTANT: this notice now also gets written to Firestore
                // room_messages, same as "has entered" already does — it used
                // to be a LOCAL-ONLY inference (added straight to this
                // device's own chatMessages, never persisted), so anyone not
                // actively watching the room at that exact moment (app
                // backgrounded, on a different tab, joins later) would simply
                // never see it, and it would never reappear even by
                // reopening the room. A deterministic doc ID (tied to the
                // departed user's own last-seen timestamp, which every
                // currently-watching client reads identically from the same
                // now-deleted presence doc) means multiple clients detecting
                // the same departure at once all write the SAME document
                // instead of creating duplicates.
                val canInferLeaves = presenceBaselineReady && !fromCache
                val nowForLeaves = System.currentTimeMillis()
                val leftUsers = if (!canInferLeaves) emptyMap() else previousRoomUsers
                    .filterKeys { uid ->
                        uid !in currentRoomUsers && uid != currentUid &&
                                // Only people this device saw active moments ago; someone
                                // last seen long ago left long ago (their own leave
                                // message or the server cleanup covers them).
                                (roomUserLastSeen[uid]?.let { nowForLeaves - it <= 120_000L } ?: true)
                    }

                leftUsers.forEach { (leftUid, leftName) ->
                    val (leftLevel, leftBadge) = previousRoomUserLevelBadge[leftUid] ?: (1L to "")
                    val leaveBadges = listOf(leftBadge) + (
                            previousRoomUserShopBadges[leftUid]?.takeIf { it.isNotEmpty() }
                                ?: roomUserShopBadges[leftName.lowercase(Locale.getDefault())]
                                ?: emptyList()
                            )
                    // Same deterministic "leave_<uid>" ID used by the explicit
                    // leave writes in leaveCurrentRoom/performLogout for this
                    // exact departure, so whichever path writes first "wins"
                    // and the other becomes a harmless overwrite of the same
                    // document instead of a second, duplicate chat message.
                    // BUG FIX (false "has left" while the person is still in the
                    // room): their presence doc can vanish for a moment — another
                    // device / the website of the same account leaving, a phone
                    // that cleaned it up, Android restarting their app — and
                    // their own heartbeat puts it back within ~20 seconds.
                    // Announcing at once posted a "has left" for someone who
                    // never left. Now we wait, then check on the SERVER: if
                    // they are back in the room or were active in the app in
                    // the last minute, nothing is posted. Their own app still
                    // posts a real Leave instantly, so real leaves are not late.
                    val visitId = previousRoomVisitIds[leftUid]
                    leaveCheckScope.launch {
                        delay(35_000L)
                        val stillGone = runCatching {
                            val presence = appDb.collection("room_presence").document(roomName)
                                .collection("users").document(leftUid)
                                .get(com.google.firebase.firestore.Source.SERVER).awaitTask()
                            if (presence.exists()) return@runCatching false
                            // talked in this room in the last 3 minutes → still here
                            if (serverNowMs() - (roomLastChatAt[leftUid] ?: 0L) < 3 * 60_000L) return@runCatching false
                            val user = appDb.collection("profiles").document(leftUid)
                                .get(com.google.firebase.firestore.Source.SERVER).awaitTask()
                            val lastActive = user.getTimestamp("lastActiveAt", com.google.firebase.firestore.DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)?.toDate()?.time ?: 0L
                            // 🟢 with liveOnline on, Firestore's lastActiveAt moves only every 5 minutes
                            serverNowMs() - lastActive > (if (LiveOnline.usable()) 6 * 60_000L else 60_000L)
                        }.getOrDefault(false) // can't check → say nothing rather than a false "has left"
                        if (stillGone) {
                            postRoomLeaveLine(appDb, roomName, leftName, leftUid, leftLevel, leaveBadges, visitId)
                        }
                    }
                }

                // Save the actual Firestore presence snapshot AFTER comparison.
                // Therefore the first snapshot never creates a false leave notice.
                previousRoomUsers = currentRoomUsers.toMap()
                previousRoomUserLevelBadge = currentRoomUserLevelBadge.toMap()
                previousRoomUserShopBadges = currentRoomUserShopBadges.toMap()
                previousRoomVisitIds = currentRoomVisitIds.toMap()
                roomUserLastSeen = currentRoomLastSeen.toMap()
                if (!fromCache) presenceBaselineReady = true

                roomPresenceRows = presenceRows.toList()
                RoomPresencePeek[roomName] = roomPresenceRows
                recomputeRoomUsers()
            }

        onDispose { registration.remove() }
    }

    // Create the room-entry notice only once for this open RoomSession.
    // Swiping between already-open room tabs must NOT create another
    // "has entered" message when the user returns to the same room.
    // A real Back/leave removes the RoomSession, so a genuinely re-entered
    // room can create a fresh entry notice.
    //
    // BUG FIX: hasAnnouncedEntry only lives in memory (Compose `remember`
    // state). Minimizing the app can let Android kill the process under
    // memory pressure; coming back then rebuilds this composable from
    // scratch with hasAnnouncedEntry reset to false, so it looked like a
    // fresh room entry every time. The room_presence doc, on the other
    // hand, is only ever deleted by an EXPLICIT leave (Back button or
    // logout) — so its mere existence means this uid's last known state
    // in this room was "still here", never actually left. Waits for
    // roomPresenceExistedBeforeThisSession (resolved by the merged presence
    // effect above, BEFORE it writes the presence doc) instead of doing its
    // own racing check, so a false "has entered" after minimizing becomes a
    // silent resume instead.
    LaunchedEffect(roomName, currentUid, roomPresenceExistedBeforeThisSession, myProfileLoadedForPresence, myPresenceSettingsReady, myRunningMerchant) {
        val existedBefore = roomPresenceExistedBeforeThisSession ?: return@LaunchedEffect
        // Wait for this user's profile so the notice carries the real level and ALL
        // Color Shop badges instead of the placeholder level 1 / no badges — and
        // for the Invisible / Presence Status settings, so an invisible user is
        // never announced.
        if (!myProfileLoadedForPresence || !myPresenceSettingsReady || myRunningMerchant == null) return@LaunchedEffect
        if (currentUid != null &&
            username.isNotBlank() &&
            username != "User" &&
            !hasAnnouncedEntry
        ) {
            hasAnnouncedEntry = true
            // ✨ My own entry effect plays for me only on a REAL entry:
            //  • not when this phone is just resuming a visit it never left
            //    (app minimized / restored by Android — presence doc still there
            //    AND this phone saved that visit)
            //  • at most once every 5 minutes per room (leave/enter spam)
            // Still in the room on ANOTHER phone counts as entering here.
            val resumingOnThisPhone = existedBefore &&
                !roomResumePrefs.getString("visit_${currentUid}_$roomName", null).isNullOrBlank()
            if (!resumingOnThisPhone && EntryFxGate.claimOwn(roomResumePrefs, roomName)) {
                requestOwnEntryFx(roomName)
            }
            if (!existedBefore && !myAnnouncementHiddenInRoom) {
                postRoomEntryLine(appDb, roomName, username, currentUid ?: "", myLevelForPresence, listOf(myBadgeIconForPresence) + myShopBadgesForPresence)
                // Once per 30 minutes (was every minute, so hopping between
                // rooms was an easy +5 XP a minute). From Level 50: once per
                // room per 24 hours (see XP_RULES_LEVEL).
                awardUserXp(db, currentUid, 5L, "room_enter", 30 * 60_000L, roomKey = roomName)
            }
        }
    }

    // BUG FIX (two "has entered" lines for one entry): the heartbeat used to
    // start at the same moment as the entry check above. On a fresh entry its
    // first update() found no presence doc yet (NOT_FOUND), so it created the
    // doc AND posted "has entered" — and the entry check posted a second one.
    // It now starts only after the entry check has finished.
    val presenceEntryResolved = roomPresenceExistedBeforeThisSession != null
    LaunchedEffect(roomName, currentUid, isInvisibleInRoom, appInForeground, presenceEntryResolved, roomClosedElsewhere, removedFromRoom, autoLeftRoom) {
        // Not while the app is in the background; it restarts (and re-checks that the
        // presence doc still exists) the moment the app is back on screen.
        if (currentUid != null && !isInvisibleInRoom && appInForeground && presenceEntryResolved && !roomClosedElsewhere && !removedFromRoom && !autoLeftRoom) {
            val presenceRef = appDb.collection("room_presence")
                .document(roomName)
                .collection("users")
                .document(currentUid)

            while (true) {
                // THE ACTUAL FIX for "'has entered' never shows again after
                // the room falsely shows 'has left'": .update() throws
                // NOT_FOUND if this uid's room_presence doc no longer
                // exists — which happens whenever the Cloud Function
                // detectStaleRoomPresence (or this room's own presence
                // listener) deleted it because the app was merely
                // backgrounded past RoomPresenceStaleCutoffMs, not actually
                // closed. Every heartbeat after that kept throwing the same
                // NOT_FOUND silently forever, so this user's presence (and
                // therefore any future "has entered" notice) never came
                // back without fully leaving and re-entering the room —
                // hasAnnouncedEntry and roomPresenceExistedBeforeThisSession
                // only get re-checked once per RoomSession, not on every
                // heartbeat. Recreating the doc AND re-announcing entry
                // right here, the moment the doc is found missing, treats
                // resuming this exact session as a genuine fresh entry
                // instead of a permanently broken heartbeat.
                // Only a real NOT_FOUND means "the presence doc is gone". The old
                // runCatching treated EVERY failure as missing — including the
                // coroutine being cancelled while leaving the room, which then
                // re-created the presence doc right after the explicit leave
                // deleted it (a ghost user, and no "has entered" next visit) — and
                // any network hiccup, which re-announced "has entered".
                val presenceWasMissing = try {
                    presenceRef.update(
                        "lastSeen", FieldValue.serverTimestamp(),
                        "level", myLevelForPresence,
                        "levelBadgeIcon", myBadgeIconForPresence,
                        "shopBadges", myShopBadgesForPresence
                    ).awaitTask()
                    false
                } catch (cancelled: kotlinx.coroutines.CancellationException) {
                    throw cancelled
                } catch (e: Exception) {
                    val code = (e as? com.google.firebase.firestore.FirebaseFirestoreException)?.code
                    if (code == com.google.firebase.firestore.FirebaseFirestoreException.Code.NOT_FOUND) {
                        // Spot gone (away too long, kicked or banned): this phone is
                        // out of the room now. No re-entry by itself and no new
                        // "has entered" — to come back, open the room again.
                        autoLeftRoom = true
                        appendLocalChatMessage("$roomName : You have been auto left due to inactivity, kick or ban by other!")
                        false
                    } else {
                        false // transient error: try again on the next beat
                    }
                }

                if (autoLeftRoom) break
                if (presenceWasMissing && username.isNotBlank() && username != "User" && !myAnnouncementHiddenInRoom) {
                    postRoomEntryLine(appDb, roomName, username, currentUid ?: "", myLevelForPresence, listOf(myBadgeIconForPresence) + myShopBadgesForPresence)
                }

                // Same lastActiveAt the Friends list's online/offline check
                // reads (see HomeDashboardPage) — being active in a room
                // counts as being active in the app, same as Home does.
                OnlineBeat.beat(appDb, currentUid) // 🟢 server memory when liveOnline is on
                // 💰 (2026-11-26) The room spot is refreshed every 2 minutes (it only
                // goes stale after 3 hours) instead of every 20 s: each refresh was a
                // write, a server trigger AND a read for everyone in the room. The
                // online dot (lastActiveAt, "online" = within 90 s) still every 40 s.
                repeat(3) { i ->
                    delay(40_000L)
                    if (i < 2) OnlineBeat.beat(appDb, currentUid)
                }
            }
        }
    }

    // Keeps this person's presence doc (level, level badge, Color Shop badges) current
    // the moment their profile loads or changes, so others' "has left" notices for
    // them carry the right badges.
    LaunchedEffect(
        currentUid, roomName, isInvisibleInRoom, myProfileLoadedForPresence,
        myLevelForPresence, myBadgeIconForPresence, myShopBadgesForPresence
    ) {
        if (currentUid == null || isInvisibleInRoom || !myProfileLoadedForPresence) return@LaunchedEffect
        appDb.collection("room_presence")
            .document(roomName)
            .collection("users")
            .document(currentUid)
            .update(
                "level", myLevelForPresence,
                "levelBadgeIcon", myBadgeIconForPresence,
                "shopBadges", myShopBadgesForPresence
            )
    }

    fun updatePresenceActivity(activity: String) {
        currentActivity = activity
        if (currentUid != null && !isInvisibleInRoom) {
            appDb.collection("room_presence")
                .document(roomName)
                .collection("users")
                .document(currentUid)
                .update(
                    "activity", activity,
                    "lastSeen", FieldValue.serverTimestamp()
                )
        }
    }

    // One live calculation message in the room.
    var liveBetMessage by session::liveBetMessage

    // Do not show an entry notice to the user who just entered.
    // Other users receive it from the live presence listener.

    var botRunning by session::botRunning
    var localRoundRequest by session::localRoundRequest
    var processedRoundRequest by session::processedRoundRequest
    var phase by session::phase
    var secondsLeft by session::secondsLeft
    var bettingEndsAt by session::bettingEndsAt
    var rollingText by session::rollingText
    var roundNumber by session::roundNumber
    var bets by session::bets
    var controllerUid by session::controllerUid

    // Shared Luxury Bot state: one controller runs the round, everyone else
    // observes the same running state, countdown, rolling text and bets.
    DisposableEffect(roomName) {
        val registration = roomGameRef.addLiveSnapshotListener { doc, _ ->
            if (doc != null && doc.exists()) {
                val sharedBotRunning = doc.getBoolean("botRunning") ?: false
                val sharedPhase = doc.getString("phase") ?: "IDLE"
                val sharedEndAt = doc.getLong("bettingEndsAt") ?: 0L
                val sharedControllerUid = doc.getString("controllerUid")

                // IMPORTANT: controllerUid identifies who runs the round.
                // It is NOT a betting permission. Any authenticated user can bet.
                // Do not gate the shared betting UI on controller presence because
                // another user's presence snapshot may arrive a moment later.
                val effectiveBotRunning =
                    sharedBotRunning &&
                            sharedPhase != "IDLE" &&
                            sharedControllerUid != null

                botRunning = effectiveBotRunning
                phase = if (effectiveBotRunning) sharedPhase else "IDLE"
                bettingEndsAt = if (effectiveBotRunning) sharedEndAt else 0L

                if (effectiveBotRunning) {
                    showIdleBotWelcome = false
                }

                secondsLeft = if (sharedPhase == "BETTING" && sharedEndAt > 0L) {
                    ((sharedEndAt - serverNowMs() + 999L) / 1000L)
                        .toInt()
                        .coerceIn(0, 40)
                } else {
                    (doc.getLong("secondsLeft") ?: 0L).toInt()
                }

                roundNumber = (doc.getLong("roundNumber") ?: 0L).toInt()
                controllerUid = sharedControllerUid
                // While the dice are rolling, every device animates them by
                // itself (see the ROLLING effect below) — don't let a stale
                // database value overwrite the animation frame.
                if (sharedPhase != "ROLLING") {
                    rollingText = doc.getString("rollingText") ?: "🎲 🎲 🎲"
                    liveBetMessage = doc.getString("liveBetMessage")
                }
                val rawBets = doc.get("bets") as? Map<*, *>
                bets = rawBets?.mapNotNull { (key, value) ->
                    val k = key as? String
                    val v = (value as? Number)?.toInt()
                    if (k != null && v != null) k to v else null
                }?.toMap() ?: emptyMap()
            }
        }
        onDispose { registration.remove() }
    }

    // Watchdog: the round itself runs entirely on the controller's device
    // (see the LaunchedEffect(localRoundRequest) below). If that device
    // crashes, loses network, gets killed, or the server restarts between
    // betting closing and the round actually settling, nobody would ever
    // reach settleLuxuryRound and every bettor's coins would stay deducted
    // forever with no result and no refund. Every client (not just the
    // controller) periodically checks for this and — if the round has
    // clearly been stuck for a while — asks the server to refund it.
    // refundStuckLuxuryBotRound is safe to call from many devices at once:
    // it atomically claims the cleanup so only the first caller's request
    // actually does anything.
    val luxuryBotFunctionsForWatchdog = remember { migFunctions() }
    LaunchedEffect(roomName, appInForeground) {
        // 🔋 only while the app is open
        if (roomName != "👻 Luxury Bot Official" || !appInForeground) return@LaunchedEffect
        while (true) {
            delay(30_000L)
            val stuckForMs = if (bettingEndsAt > 0L) {
                serverNowMs() - bettingEndsAt
            } else 0L
            if (botRunning && phase != "IDLE" && stuckForMs > 3 * 60_000L) {
                luxuryBotFunctionsForWatchdog.getHttpsCallable("refundStuckLuxuryBotRound")
                    .call(mapOf("roomId" to "👻 Luxury Bot Official"))
                    .addOnFailureListener { error ->
                        android.util.Log.e(
                            "LUXURY_WATCHDOG",
                            "refundStuckLuxuryBotRound failed: ${error.message}",
                            error
                        )
                    }
            }
        }
    }

    // Fast rescue watcher: with many concurrent bettors, relying on just
    // ONE person's device (the round controller) to carry betting through
    // to settlement — and otherwise waiting up to the 3-minute refund
    // watchdog above — meant a locked screen, a backgrounded app, or a
    // brief network drop on that ONE device could leave everyone else
    // staring at a stuck round for minutes. Every device in the room now
    // checks every few seconds whether betting has clearly ended without
    // the round moving past it, and if so tries to settle it themselves.
    // settleLuxuryRound's own server-side check only allows this once the
    // deadline has passed by a short grace period, and atomically claims
    // the settlement first — so this is safe even with 15-20 devices all
    // noticing and trying at once; only the first one actually does
    // anything, the rest see it's already handled.
    //
    // Checks CALCULATING and ROLLING too, not just BETTING — this used to
    // only fire while phase was still "BETTING", so if the controller's
    // device died partway through its own local "Calculating result..." /
    // "Rolling Dice..." animation (a few seconds of client-only work before
    // the real result is computed and posted), the room got stuck showing
    // a frozen mid-roll message forever: this watcher's own condition
    // never matched once phase had already moved past betting, so it never
    // even tried. runLuxurySettlementCore already accepts any of these
    // three phases, so nothing server-side needed to change.
    LaunchedEffect(roomName, appInForeground) {
        // 🔋 only while the app is open
        if (roomName != "👻 Luxury Bot Official" || !appInForeground) return@LaunchedEffect
        while (true) {
            delay(3_000L)
            val stuckForMs = if (bettingEndsAt > 0L) {
                serverNowMs() - bettingEndsAt
            } else 0L
            val phaseCanBeRescued = phase == "BETTING" || phase == "CALCULATING" || phase == "ROLLING"
            if (botRunning && phaseCanBeRescued && stuckForMs in 9_000L..150_000L) {
                val rescuedRound = roundNumber
                migFunctions()
                    .getHttpsCallable("settleLuxuryRound")
                    .call(mapOf("roomId" to "👻 Luxury Bot Official", "roundNumber" to rescuedRound))
                    .addOnSuccessListener { rescueResult ->
                        @Suppress("UNCHECKED_CAST")
                        val data = rescueResult.data as? Map<String, Any?> ?: emptyMap()
                        // duplicate == true means another device's rescue
                        // attempt (or the real controller) already settled
                        // this exact round and posted the result — this
                        // device should NOT post it again.
                        if (data["duplicate"] == true) return@addOnSuccessListener

                        @Suppress("UNCHECKED_CAST")
                        val resultRaw = data["result"] as? List<Map<String, Any?>> ?: emptyList()
                        val result = resultRaw.mapNotNull { item ->
                            val character = item["character"] as? String
                            val multiplier = (item["multiplier"] as? Number)?.toInt()
                            if (character != null && multiplier != null) character to multiplier else null
                        }
                        val resultText = result.joinToString(" | ") { pair -> "${pair.first} ${pair.second}x" }

                        @Suppress("UNCHECKED_CAST")
                        val payoutRaw = data["payouts"] as? List<Map<String, Any?>> ?: emptyList()
                        val payoutLines = buildString {
                            val grouped = payoutRaw.groupBy { it["uid"] as? String ?: "" }
                            grouped.values.forEach { group ->
                                val name = group.firstOrNull()?.get("username") as? String
                                if (!name.isNullOrBlank()) append(name).append("\n")
                                group.forEachIndexed { index, item ->
                                    val character = item["character"] as? String ?: return@forEachIndexed
                                    val betAmount = (item["betAmount"] as? Number)?.toLong() ?: 0L
                                    val winAmount = (item["amount"] as? Number)?.toLong() ?: 0L
                                    append("${index + 1}. ${character.substringAfter(" ")}  | Bet: $betAmount | Won: $winAmount coins\n")
                                }
                                append("\n")
                            }
                        }.trim()

                        val resultMessage = if (payoutLines.isNotBlank()) {
                            "👻 Luxury Bot: Result\n$resultText\n$payoutLines"
                        } else {
                            "👻 Luxury Bot: Result\n$resultText\nNo winning bet was placed."
                        }
                        appendLuxuryRoundMessage(resultMessage, "luxury_result_$rescuedRound")
                        appendLuxuryRoundMessage(
                            "👻 Luxury Bot: Game over. Type !start to start a new round.",
                            "luxury_gameover_$rescuedRound"
                        )

                        // Commission aggregation normally runs right after
                        // settlement on the controller's own device — do
                        // the same here so a rescued round doesn't silently
                        // skip mentor/merchant earnings.
                        //
                        // IMPORTANT: this must run BEFORE controllerUid gets
                        // reset to null below. finalizeLuxuryRoundCommissions
                        // checks controllerUid === (the caller's own uid) for
                        // authorization — that's still the ORIGINAL
                        // controller's uid at this point, not this rescuing
                        // device's uid, so calling it here would always fail
                        // with permission-denied ("Earnings aggregation could
                        // not be finalized") once controllerUid had already
                        // been cleared. The reset below intentionally comes
                        // after, not before.
                        migFunctions()
                            .getHttpsCallable("finalizeLuxuryRoundCommissions")
                            .call(mapOf("roomId" to "👻 Luxury Bot Official", "roundNumber" to rescuedRound))
                            .addOnFailureListener { commissionError ->
                                android.util.Log.e(
                                    "LUXURY_RESCUE",
                                    "finalizeLuxuryRoundCommissions failed after rescue: ${commissionError.message}",
                                    commissionError
                                )
                            }

                        roomGameRef.update(
                            "phase", "IDLE",
                            "botRunning", false,
                            "liveBetMessage", null,
                            "result", result,
                            "controllerUid", null
                        )
                    }
                    .addOnFailureListener { error ->
                        // Expected most of the time — either someone else's
                        // rescue attempt (or the real controller) already
                        // beat this device to it, or the grace period
                        // hadn't quite elapsed yet on this device's clock.
                        // Not worth surfacing to the user.
                        android.util.Log.d(
                            "LUXURY_RESCUE",
                            "settleLuxuryRound rescue attempt not needed/failed: ${error.message}"
                        )
                    }
            }
        }
    }

    // When the shared game ends/stops, the current user's room activity
    // automatically returns to "In Room". Users who place a bet change
    // their own activity to the game name, so every user sees it live.
    LaunchedEffect(botRunning) {
        if (!botRunning && currentActivity != "In Room") {
            updatePresenceActivity("In Room")
        }
    }

    var selectedBetAmount by session::selectedBetAmount
    LaunchedEffect(Unit) {
        LuxuryAmountMemory.bot?.let { if (selectedBetAmount != it) selectedBetAmount = it }
    }
    var lastBetAt by session::lastBetAt
    // FIX (hidden bids came back after swiping to another room and back): these
    // lived only in this page, which is rebuilt when it slides back in — they
    // now live in the room's session, like the bet amount.
    var showBetTotals by session::showBetTotals
    var showOwnBetMessages by session::showOwnBetMessages
    var betBarCollapsed by session::betBarCollapsed

    // "Eye mode" (showOwnBetMessages = true, only this device's own bet
    // confirmations shown) is meant for filtering the feed WHILE a round is
    // actively being bet on — reactive to `phase` (not tied to which device
    // ended the round), so it resets back to normal View mode for everyone
    // watching once a round finishes, instead of silently staying in
    // Eye mode into the next round.
    LaunchedEffect(phase) {
        if (phase == "IDLE") {
            showOwnBetMessages = false
        }
    }

    // Which characters THIS device's own user has personally bet on this
    // round — separate from `bets`, which is the shared total across every
    // bettor in the room. The character buttons' yellow "selected" highlight
    // used to be driven by `bets[character] > 0`, i.e. whether ANYONE had
    // bet on that character — so one user's bet on Police lit up Police
    // yellow on every other device in the room too, even for people who
    // never touched it themselves. Reset whenever a new round starts.
    var myBetCharacters by remember(roomName) { mutableStateOf(emptySet<String>()) }
    // Same idea for the AMOUNT shown under each character — this used to be
    // `bets[character]`, the shared total across every bettor in the room,
    // so everyone's bet box showed the same combined number instead of
    // "how much did I personally put on this character". Tracked locally
    // per character and reset with every new round, just like
    // myBetCharacters above.
    var myBetAmounts by remember(roomName) { mutableStateOf(emptyMap<String, Int>()) }
    // What the box SHOWS the moment a bet is tapped, before the server has confirmed it: the
    // character's confirmed total plus the bets still on their way. The box shows whichever is
    // larger (confirmed, or this). A bet the server refuses is taken back out at once.
    var optimisticBetTotals by remember(roomName) { mutableStateOf(emptyMap<String, Int>()) }
    LaunchedEffect(roomName, roundNumber) {
        myBetCharacters = emptySet()
        myBetAmounts = emptyMap()
        optimisticBetTotals = emptyMap()
    }

    // Auto-minimize the bet box the instant this device's own countdown
    // reaches 0 — no need to wait for the user to tap "−" once betting is
    // over. And when the NEXT round's betting window opens (a fresh
    // roundNumber), auto-expand it again so it doesn't stay stuck collapsed
    // from the previous round.
    // Read through snapshotFlow, NOT as an effect key: a key is read while the room screen is
    // being composed, so every tick of the countdown re-ran the WHOLE (huge) room screen —
    // once a second, blocking the main thread for a moment, which is exactly when taps on
    // the character boxes were getting lost.
    LaunchedEffect(roomName) {
        snapshotFlow { phase == "BETTING" && secondsLeft <= 0 }.collect { bettingOver ->
            if (bettingOver) betBarCollapsed = true
        }
    }
    LaunchedEffect(roomName, roundNumber) {
        betBarCollapsed = false
    }

    fun isBettingMessage(text: String): Boolean =
        text.contains(" placed ", ignoreCase = true) &&
                text.contains(" coins on ", ignoreCase = true)

    fun isMyBettingMessage(text: String): Boolean =
        isBettingMessage(text) && text.contains("$username placed ", ignoreCase = true)

    // IMPORTANT: this is display throttling only. The Cloud Function still
    // accepts every valid manual bet and stores every wager separately.
    // If 100 users bet together, all 100 are kept in luxuryBetDocs; this
    // coroutine only controls when each accepted message becomes visible.
    //
    // Own bets skip the throttle entirely and release as soon as they're
    // seen. The 1-per-second pacing below only applies to OTHER users'
    // bets — it exists so 100 people betting at once doesn't flood
    // everyone's screen with a burst of messages, not to slow down seeing
    // your own confirmations. Previously every bet (including your own)
    // queued at 1/second, so your bet BOX total (always live) and the
    // matching chat confirmation could visibly drift out of sync — e.g. the
    // box already reading 36k while chat still only showed "24000", making
    // it look like a bet on a DIFFERENT, later-clicked character had
    // somehow landed back on the one you bet on earlier, when really it was
    // just an old confirmation for your own already-placed bet still
    // sitting in the queue.
    // 🔋 Battery: runs ONLY in the Luxury Bot room and only while the app is
    // open (it used to wake up 10 times a second in every room, even in the
    // background). Queued bets carry on as soon as the app is back.
    LaunchedEffect(roomName, appInForeground) {
        if (roomName != "👻 Luxury Bot Official" || !appInForeground) return@LaunchedEffect
        while (true) {
            if (roomName == "👻 Luxury Bot Official") {
                val pending = session.luxuryBetDocs.keys
                    .asSequence()
                    .filter { it !in session.luxuryReleasedBetIds }

                val ownNextId = pending
                    .filter { id -> session.luxuryBetDocs[id]?.getString("senderUid") == currentUid }
                    .minByOrNull { id ->
                        session.luxuryBetDocs[id]?.let { safeCreatedAtMillis(it, Long.MAX_VALUE) } ?: Long.MAX_VALUE
                    }

                if (ownNextId != null) {
                    session.luxuryReleasedBetIds = session.luxuryReleasedBetIds + ownNextId
                    // Bet box total is derived from THIS SAME message
                    // document the instant it becomes visible in chat —
                    // not from a separately-timed source — so the box and
                    // the confirmation the user is looking at can never
                    // show different numbers; they're reading the same
                    // field of the same document, updated in the same
                    // recomposition.
                    @Suppress("UNCHECKED_CAST")
                    val releasedDoc = session.luxuryBetDocs[ownNextId]
                    @Suppress("UNCHECKED_CAST")
                    val releasedPersonalBets = releasedDoc?.get("personalBets") as? Map<String, Any?>
                    if (releasedPersonalBets != null) {
                        myBetAmounts = myBetAmounts + releasedPersonalBets.mapNotNull { (c, v) ->
                            val amt = (v as? Number)?.toInt() ?: return@mapNotNull null
                            c to amt
                        }
                        val betCharacter = releasedDoc.getString("character")
                        if (betCharacter != null) myBetCharacters = myBetCharacters + betCharacter
                    }
                    // Bridges the gap until the room-message listener's own
                    // next tick naturally includes this now-released id in
                    // its wholesale rebuild of chatMessages (that rebuild
                    // only re-runs on the NEXT Firestore snapshot event, not
                    // the instant luxuryReleasedBetIds changes here) — this
                    // is what let the bet box visibly race ahead of the
                    // chat confirmation by up to a full bet. Safe to append
                    // directly: the next listener tick REPLACES chatMessages
                    // wholesale rather than appending on top, so this never
                    // creates a duplicate — it just gets superseded once
                    // Firestore's own event confirms the same text.
                    val releasedText = releasedDoc?.getString("text")?.trim()
                    if (!releasedText.isNullOrBlank()) {
                        chatMessages = chatMessages + releasedText
                        session.hasReceivedNewRoomMessage = true
                    }
                    delay(100L)
                    continue
                }

                val nextId = pending
                    .minByOrNull { id ->
                        session.luxuryBetDocs[id]?.let { safeCreatedAtMillis(it, Long.MAX_VALUE) } ?: Long.MAX_VALUE
                    }

                if (nextId != null) {
                    session.luxuryReleasedBetIds = session.luxuryReleasedBetIds + nextId
                    // Same reasoning as the own-bet branch above: bridges
                    // the gap until the room-message listener's own next
                    // tick naturally picks this release up — safe since
                    // that tick replaces chatMessages wholesale rather than
                    // appending, so this can never end up duplicated.
                    val releasedText = session.luxuryBetDocs[nextId]?.getString("text")?.trim()
                    if (!releasedText.isNullOrBlank()) {
                        chatMessages = chatMessages + releasedText
                        session.hasReceivedNewRoomMessage = true
                    }
                    // First queued bet appears immediately; subsequent loop
                    // iterations are separated by exactly one second.
                    delay(1000L)
                    continue
                }
            }
            delay(100L)
        }
    }

    // Includes the ghost emoji prefix so every "$botName: ..." message built
    // client-side (appendChatMessage("$botName: ...")) starts with "👻 " —
    // matching the Cloud Function-authored bet messages exactly. Without
    // this, only Cloud-Function messages got the correct pink "Luxury Bot:"
    // highlight; client-built ones (Calculating result, Game over, Bet
    // rejected, etc.) fell through to generic blue sender-name styling
    // instead, since the render logic only applies the bot highlight to
    // text starting with "👻".
    val botName = "👻 Luxury Bot"
    val chars = PhantomCharacters
    val isPhantomOfficialRoom = roomName == "👻 Luxury Bot Official"
    val rollingFaces = listOf("🕵️", "🥷", "👮", "👨", "🧑‍🌾", "💰")

    // Rolling-dice animation, drawn on this device while the room is in the
    // ROLLING phase (the phase itself is written once by the controller).
    LaunchedEffect(phase, roomName) {
        if (roomName != "👻 Luxury Bot Official" || phase != "ROLLING") return@LaunchedEffect
        while (phase == "ROLLING") {
            rollingText = List(3) { rollingFaces.random() }.joinToString("  ")
            liveBetMessage = "👻 Luxury Bot: Rolling Dice... $rollingText"
            delay(180L)
        }
    }

    // The server writes a short result note (wonAmount / resultRound) onto the
    // player's own bet document when a round ends. Show it once, right away.
    DisposableEffect(roomName, currentUid) {
        if (roomName != "👻 Luxury Bot Official" || currentUid == null) {
            return@DisposableEffect onDispose { }
        }
        val registration = roomGameRef.collection("user_bets").document(currentUid)
            .addSnapshotListener { doc, _ ->
                if (doc == null || !doc.exists()) return@addSnapshotListener
                val resultRound = doc.getLong("resultRound")?.toInt() ?: return@addSnapshotListener
                if (resultRound <= session.lastResultPopupRound) return@addSnapshotListener
                session.lastResultPopupRound = resultRound
                // An old result (say the player just opened the room) is not news.
                val resultAt = doc.getLong("resultAt") ?: 0L
                if (serverNowMs() - resultAt > 45_000L) return@addSnapshotListener
                val won = doc.getLong("wonAmount") ?: 0L
                val bet = doc.getLong("totalBet") ?: 0L
                if (bet > 0L) roundResultPopup = Triple(resultRound, won, bet)
            }
        onDispose { registration.remove() }
    }

    // 🤖 LowCard / Cricket Bot switched on in THIS room (/bot lowcard,
    // /bot cricket — written by the roomBotControl Cloud Function).
    var roomActiveBot by remember(roomName) { mutableStateOf<String?>(null) }
    DisposableEffect(roomName) {
        val reg = appDb.collection("room_bots").document(roomName)
            .addSnapshotListener { d, e ->
                if (e != null) {
                    // Usually firestore.rules not letting the app read
                    // room_bots — keep what we know instead of wiping it.
                    android.util.Log.e("ROOM_BOTS", "room_bots listener failed for $roomName: ${e.message}", e)
                    return@addSnapshotListener
                }
                roomActiveBot = d?.getString("bot")?.ifBlank { null }
            }
        onDispose { reg.remove() }
    }

    // Keep this phone's idea of "server time" fresh for the bot rooms.
    LaunchedEffect(roomName, roomActiveBot) {
        if (roomName != "👻 Luxury Bot Official" && roomName != LOWCARD_OFFICIAL_ROOM && roomActiveBot == null) return@LaunchedEffect
        while (true) {
            syncServerClock()
            delay(5 * 60_000L)
        }
    }

    // ==================== LOWCARD OFFICIAL (in-room, like Luxury Bot) ====================
    // LowCard used to be its own separate Page/screen with a custom header
    // bar. It now opens exactly like Luxury Bot — as a normal room tab,
    // rendered through this same FullRoomPage — so the top bar, welcome
    // bubbles, message list and input bar are all the shared, ordinary room
    // UI. Only the bet box below is LowCard-specific, same as Luxury Bot's.
    // …or any room where LowCard Bot was switched on with /bot lowcard.
    val isLowCardOfficial = roomName == LOWCARD_OFFICIAL_ROOM || roomActiveBot == "lowcard"
    // Game rooms: every chat line (yours too) sits on the left, like the bot's.
    // 📏 Full-width chat (miglife): EVERY room's lines run across the whole chat
    // like the game rooms' — plain "name: message" lines without a narrow
    // bubble (your own lines keep their right-hand bubble). It used to be only
    // the game rooms and the Classic style.
    @Suppress("KotlinConstantConditions")
    // web style: messages are bubbles (others left, mine right), not full-width lines
    val fullWidthChat = false
    val isGameRoomLeftChat = isPhantomOfficialRoom || roomName == LOWCARD_OFFICIAL_ROOM ||
            roomName == TEEN_PATTI_OFFICIAL_ROOM || roomName == LUDO_OFFICIAL_ROOM || roomName == CRICKET_OFFICIAL_ROOM ||
            roomName == ROYALE_OFFICIAL_ROOM || roomName == TN_OFFICIAL_ROOM || roomName == TN_FREE_ROOM || roomName == LUDO_FREE_ROOM || roomName == LUXURY_BET_ROOM ||
            roomName == TRIVIA_ROOM || roomName == NUMBER_GUESS_ROOM || roomName == HORSE_RACE_ROOM || roomName == LIAR_DICE_ROOM ||
            roomName == ROYAL_TREASURE_ROOM
    // 🏏 Cricket Bot (null in every other room) — see CricketGame.kt.
    val cricketState = rememberCricketGame(roomName, enabledHere = roomActiveBot == "cricket")
    // 🎴 Teen Patti (null in every other room) — see TeenPattiGame.kt.
    val teenPattiState = rememberTeenPatti(roomName, currentUid) { line -> appendLocalChatMessage(line) }
    // 🎲 Ludo (null in every other room) — see LudoGame.kt.
    val ludoState = rememberLudo(roomName, currentUid) { line -> appendLocalChatMessage(line) }
    // 👑 MIG Royale (null in every other room) — see RoyaleGame.kt.
    val royaleState = rememberRoyale(roomName, currentUid) { line -> appendLocalChatMessage(line) }
    // 🃏 29 (null in every other room) — see TwentyNineGame.kt.
    val tnState = rememberTwentyNine(roomName, currentUid) { line -> appendLocalChatMessage(line) }
    // 🧠 Trivia (null in every other room) — see TriviaGame.kt.
    // Only in the 🧠 Trivia room, or a chat room where /bot trivia is ON.
    val triviaState = rememberTrivia(roomName, currentUid, enabledHere = roomActiveBot == "trivia") { line -> appendLocalChatMessage(line) }
    // 🎯 Number Guess / 🐎 Horse Race (null in every other room) — see GuessRaceGames.kt.
    val numGuessState = rememberNumGuess(roomName) { line -> appendLocalChatMessage(line) }
    val horseRaceState = rememberHorseRace(roomName) { line -> appendLocalChatMessage(line) }
    // 🎲 Liar's Dice (null in every other room) — see LiarDiceGame.kt.
    val liarDiceState = rememberLiarDice(roomName, currentUid) { line -> appendLocalChatMessage(line) }
    // 👑 Royal Treasure (null in every other room) — see RoyalTreasureGame.kt.
    val royalTreasureState = rememberRoyalTreasure(roomName, currentUid) { line -> appendLocalChatMessage(line) }
    // 🎰 Luxury Bet (null in every other room) — see LuxuryBetGame.kt. Runs on the server.
    val luxuryBetState = rememberLuxuryBet(roomName, currentUid) { line -> appendLocalChatMessage(line) }
    // 🃏 LowCard Bot (null in every other room) — see LowCardGame.kt.
    val lowCardState = rememberLowCardGame(
        roomName = roomName,
        enabledHere = roomActiveBot == "lowcard",
        myUid = currentUid,
        session = session,
        say = { line -> appendLocalChatMessage(line) },
        post = { line -> appendChatMessage(line) }
    )

    // Live "is a game running?" line shown under "Currently in this room".
    // Starts from the last line seen for this room, so it shows on the very first frame.
    var gameRoomStatusLine by remember(roomName) { mutableStateOf(GameStatusLinePeek[roomName]) }
    DisposableEffect(roomName, roomActiveBot) {
        val botName = when (roomName) {
            CRICKET_OFFICIAL_ROOM -> "Cricket Bot"
            LOWCARD_OFFICIAL_ROOM -> "LowCard Bot"
            LUDO_OFFICIAL_ROOM, LUDO_FREE_ROOM -> "Ludo Bot"
            ROYALE_OFFICIAL_ROOM -> "MIG Royale Bot"
            TN_OFFICIAL_ROOM, TN_FREE_ROOM -> "29 Bot"
            TEEN_PATTI_OFFICIAL_ROOM -> "Teen Patti Bot"
            else -> when (roomActiveBot) {
                "lowcard" -> "LowCard Bot"
                "cricket" -> "Cricket Bot"
                else -> null
            }
        }
        if (botName == null) {
            gameRoomStatusLine = null
            return@DisposableEffect onDispose { }
        }
        val reg = appDb.collection("room_game").document(roomName)
            .addLiveSnapshotListener { doc, _ ->
                // 29 writes "running" / "entry" (the other games "gameRunning" / "entryCost")
                val running = doc?.getBoolean("gameRunning") == true || doc?.getBoolean("running") == true
                val phase = doc?.getString("phase").orEmpty().uppercase()
                val cost = (doc?.getLong("entryCost") ?: doc?.getLong("entry") ?: doc?.getLong("fee") ?: doc?.getLong("boot") ?: 200L)
                val costText = if (roomName == TN_FREE_ROOM || roomName == LUDO_FREE_ROOM) "free — no coins" else "${"%,d".format(cost)} coins"
                val gameName = botName.removeSuffix(" Bot")
                gameRoomStatusLine = when {
                    running && phase.contains("JOIN") ->
                        "$botName: $gameName game is running. !j to join. Cost $costText"
                    running && (roomName == LUDO_OFFICIAL_ROOM || roomName == LUDO_FREE_ROOM || roomName == TEEN_PATTI_OFFICIAL_ROOM || isTwentyNineRoom(roomName)) ->
                        "$botName: Games are running. Type !start to open your own table (many tables can play at once)."
                    running ->
                        "$botName: A $gameName game is in progress. Wait for it to finish, then type !start to play."
                    else ->
                        "$botName: No game running. Type !start to start a game (cost $costText)."
                }
                gameRoomStatusLine?.let { GameStatusLinePeek[roomName] = it }
            }
        onDispose { reg.remove() }
    }
    LaunchedEffect(roomName) {
        // Tab switching keeps this room's existing scroll position.
        // A newly created RoomSession starts at the normal top position.
        session.hasReceivedNewRoomMessage = false
    }

    // ROOM CHAT SCROLL CONTROLLER
    // - New/local/Firestore messages always move the feed to the newest item.
    // - During Luxury Bot ROLLING, keep the live rolling card pinned at the bottom.
    // - The Room page itself does not intercept vertical drag, so the LazyColumn
    //   remains manually scrollable by finger.
    // SMOOTH FIX ("room text jerks when I come back to the app"): coming back
    // from another app, the messages that arrived meanwhile (an entry line,
    // a chat line…) landed and the feed SNAPPED to the bottom in one frame —
    // a visible jolt. A few new lines now SLIDE in smoothly; only a big batch
    // (first load, many missed messages) still jumps straight to the end.
    var lastAutoScrollTotal by remember(roomName) { mutableIntStateOf(0) }
    // when the chat last moved down for a new line (a busy feed jumps instead of gliding)
    var chatGlideJob by remember(roomName) { mutableStateOf<kotlinx.coroutines.Job?>(null) }

    // FIX ("coming back from Chrome, the room flashes the top cards and then
    // jumps"): while the phone is busy in another app, Android often closes
    // miglife to free memory. Coming back rebuilds the room from scratch —
    // the chat is empty for a moment, so the welcome / announcement cards
    // showed where the chat was, and then everything jumped down when the
    // messages loaded. A room that is being RESUMED (this visit is still
    // saved on the phone) now stays invisible until its messages are in and
    // the feed is already at the bottom — so it appears in one piece.
    // ⚡ Only the room you are LOOKING at hides while it loads. A neighbour room
    // (built in the background so it can slide in) must never be invisible —
    // swiping into it showed a blank white page for up to 1.8 s, which made
    // every swipe feel heavy. Its lines simply appear as they arrive.
    val resumingVisit = remember(roomName) {
        chatMessages.isEmpty() && visibleRoomName == roomName &&
            !roomResumePrefs.getString("visit_${currentUid}_$roomName", null).isNullOrBlank()
    }
    var chatRevealed by remember(roomName) { mutableStateOf(!resumingVisit) }
    LaunchedEffect(roomName) {
        if (!chatRevealed) {
            delay(900L) // never hide longer than this (empty room, slow network)
            chatRevealed = true
        }
    }

    // How many new lines arrived while you were scrolled up (the ⬇ pill).
    var newBelowCount by remember(roomName) { mutableIntStateOf(0) }
    // what those lines were: people / bots / a mention of me (for the smart pill)
    var newBelowStats by remember(roomName) { mutableStateOf(NewBelowStats()) }
    var newBelowSeen by remember(roomName) { mutableIntStateOf(0) }
    val newMsgScope = rememberCoroutineScope()
    // Back at the newest line (by finger or the pill) → pill goes away.
    LaunchedEffect(chatListState) {
        snapshotFlow { chatListState.canScrollBackward }.collect { up ->
            if (!up) { newBelowCount = 0; newBelowStats = NewBelowStats() }
        }
    }
    // Only a real FINGER drag counts as "the user is scrolling". (isScrollInProgress
    // is also true while WE are animating down to the newest line — when a game
    // bot posted several lines in a row, the 2nd line then looked like "user is
    // scrolling" and the chat stopped following, showing the ⬇ pill instead.)
    val chatUserDragging by chatListState.interactionSource.collectIsDraggedAsState()
    // 📌 Follow the newest line until the FINGER takes the chat up. (In a fast bet
    // round lines came every ~100 ms; each one cancelled the glide down halfway,
    // the list drifted a few lines up and then counted as "you scrolled up" — the
    // chat froze with a "new messages" pill until the round ended.)
    var followNewest by remember(roomName) { mutableStateOf(true) }
    LaunchedEffect(chatListState) {
        snapshotFlow { chatUserDragging to chatListState.canScrollBackward }.collect { (dragging, up) ->
            if (!up) followNewest = true
            else if (dragging) followNewest = false
        }
    }
    LaunchedEffect(chatMessages.size, liveBetMessage, phase, showOwnBetMessages) {
        val totalItems = chatListState.layoutInfo.totalItemsCount
        if (totalItems <= 0) return@LaunchedEffect

        // Wait until Compose has laid out the changed list/live card.
        delay(50)

        // the lines that arrived since the last run (for the smart pill)
        if (chatMessages.size < newBelowSeen) newBelowSeen = 0
        val arrivedLines = chatMessages.drop(newBelowSeen)
        newBelowSeen = chatMessages.size

        // 🧱 reverseLayout: item 0 is the NEWEST line, at the bottom.
        val latestItems = chatListState.layoutInfo.totalItemsCount
        val added = latestItems - lastAutoScrollTotal
        val firstRun = lastAutoScrollTotal == 0
        lastAutoScrollTotal = latestItems
        if (latestItems > 0) {
            val stillLoading = resumingVisit && chatMessages.isEmpty()
            // Already showing the newest line, glued to the bottom: nothing to move.
            if (!chatListState.canScrollBackward) {
                if (!stillLoading) chatRevealed = true
                return@LaunchedEffect
            }
            // The list keeps the line you were looking at in place when new lines
            // arrive below it, so the index already moved up by `added`: judge
            // where you were BEFORE they came (a burst of 5+ bot lines used to
            // count as "you scrolled up").
            val nearEnd = followNewest ||
                (chatListState.firstVisibleItemIndex - added.coerceAtLeast(0)) <= 4
            // ✋ NEVER fight the finger: while you are scrolling, or while you
            // are up reading older lines, new lines don't drag you down — the
            // "⬇ new messages" pill appears instead. Your OWN message always
            // brings you back to the bottom.
            val lastLine = chatMessages.lastOrNull().orEmpty()
            val mine = lastLine.startsWith("$username:", ignoreCase = true) ||
                lastLine.startsWith("$username ", ignoreCase = true)
            if (!firstRun && chatRevealed && !mine && added > 0 &&
                (chatUserDragging || !nearEnd)
            ) {
                newBelowCount += added
                newBelowStats = newBelowStats.plus(arrivedLines, roomName, username)
                return@LaunchedEffect
            }
            // 📌 Stay glued to the bottom with ONE instant step. (A glide used to
            // run for every new line; in a busy game room the bet lines come
            // every fraction of a second, each glide was cut short by the next
            // and the chat kept bumping against the bet box.) A single slow
            // line far apart from others still glides.
            // 🌊 Smooth glide: one glide runs to the newest line and keeps going
            // while more lines arrive (the target is always item 0). A new line
            // no longer cancels the glide halfway, which made the chat jump in steps.
            if (chatRevealed && !firstRun && added >= 1 && nearEnd && appInForeground &&
                chatListState.firstVisibleItemIndex <= 60
            ) {
                if (chatGlideJob?.isActive != true) {
                    chatGlideJob = newMsgScope.launch { chatListState.animateScrollToItem(0) }
                }
            } else {
                chatGlideJob?.cancel()
                chatListState.scrollToItem(0)
            }
            if (!stillLoading) chatRevealed = true
        }
    }

    // (Keyboard / box opening: nothing to do here any more — with the
    // bottom-anchored list the newest lines stay on top of the keyboard and
    // every box by themselves.)

    // Shared countdown: derive the remaining time from one absolute end time.
    // This prevents Firestore snapshot races from freezing the timer at values
    // such as 8 seconds.
    LaunchedEffect(bettingEndsAt, botRunning, phase) {
        if (!botRunning || phase != "BETTING" || bettingEndsAt <= 0L) return@LaunchedEffect

        while (botRunning && phase == "BETTING") {
            val remaining = ((bettingEndsAt - serverNowMs() + 999L) / 1000L)
                .toInt()
                .coerceIn(0, 40)
            secondsLeft = remaining

            if (remaining <= 0) break
            delay(250L)
        }
    }

    // Any signed-in user may START. This used to write straight to
    // room_game from the client, but firestore.rules requires isAdminStaff()
    // to create/update that document — so a normal user's start silently
    // failed with permission-denied. Now calls a Cloud Function (admin SDK,
    // bypasses rules) instead, same pattern as betting/settlement already use.
    // True from the tap on ▶ until the server answers: the button shows "…" straight away
    // and a second tap cannot start a second request.
    var botStarting by remember(roomName) { mutableStateOf(false) }

    fun startBotExplicitly() {
        if (!isPhantomOfficialRoom || currentUid == null || botStarting) return
        botStarting = true

        // INSTANT: show the round the moment ▶ is tapped, without waiting for the server.
        // Betting stays switched off until the server confirms (see botStarting below); if the
        // server says no, this is undone right away.
        botRunning = true
        phase = "BETTING"
        bettingEndsAt = serverNowMs() + 40_000L
        secondsLeft = 40

        migFunctions().getHttpsCallable("startLuxuryRound")
            .call(emptyMap<String, Any>())
            .addOnSuccessListener { result ->
                botStarting = false
                @Suppress("UNCHECKED_CAST")
                val data = result.data as? Map<String, Any?> ?: emptyMap()
                val claimed = data["claimed"] as? Boolean ?: false
                if (!claimed) {
                    appendLocalChatMessage("$botName: A round is already running.")
                    // Somebody else's round is the real one: take the real state.
                    roomGameRef.get().addOnSuccessListener { doc ->
                        roundNumber = (doc.getLong("roundNumber") ?: 0L).toInt()
                        controllerUid = doc.getString("controllerUid")
                        botRunning = doc.getBoolean("botRunning") ?: false
                        phase = if (botRunning) doc.getString("phase") ?: "IDLE" else "IDLE"
                        bettingEndsAt = if (botRunning) doc.getLong("bettingEndsAt") ?: 0L else 0L
                    }
                    return@addOnSuccessListener
                }

                val serverRound = (data["roundNumber"] as? Number)?.toInt()
                if (serverRound != null) {
                    // The server told us everything: show the round at once, without another
                    // trip to the database.
                    roundNumber = serverRound
                    controllerUid = currentUid
                    botRunning = true
                    phase = "BETTING"
                    // Count down to the server's own closing time, not to "now + 40 s" measured
                    // on this phone a moment later: that was up to a second too long, and every
                    // tap in that extra second came back "Betting is closed".
                    val serverEnd = (data["bettingEndsAt"] as? Number)?.toLong() ?: 0L
                    if (serverEnd > 0L) {
                        session.luxuryServerEndsAt = serverEnd
                        bettingEndsAt = serverEnd
                        secondsLeft = ((serverEnd - serverNowMs() + 999L) / 1000L).toInt().coerceIn(1, 40)
                    }
                    session.luxuryClaimVerified = true
                    updatePresenceActivity("🎮 Luxury Bot • Hosting")
                    localRoundRequest += 1
                } else {
                    // An older server answer without the round number: read it, as before.
                    roomGameRef.get().addOnSuccessListener { doc ->
                        roundNumber = (doc.getLong("roundNumber") ?: 0L).toInt()
                        controllerUid = doc.getString("controllerUid")
                        botRunning = doc.getBoolean("botRunning") ?: false
                        phase = doc.getString("phase") ?: "IDLE"
                        updatePresenceActivity("🎮 Luxury Bot • Hosting")
                        localRoundRequest += 1
                    }
                }
            }
            .addOnFailureListener { error ->
                botStarting = false
                // Undo the instant display.
                botRunning = false
                phase = "IDLE"
                bettingEndsAt = 0L
                secondsLeft = 0
                appendLocalChatMessage(
                    "$botName: Could not start the bot. ${error.localizedMessage ?: "Please try again."}"
                )
            }
    }

    // One claimed controller runs exactly one complete round.
    // The round coroutine is also keyed by botRunning.
    // When Admin/Staff presses STOP and Firestore changes botRunning to false,
    // Compose cancels this coroutine immediately. This prevents an old round
    // from continuing to accept bets after "Bot stopped".
    // The mid-round guards below used to trust the local reactive
    // `botRunning` var directly. That var is ALSO written, concurrently, by
    // the room_game snapshot listener (the DisposableEffect above) — if that
    // listener's callback fires at the wrong moment (e.g. right as this
    // coroutine's own writes are landing back in a fresh snapshot), it can
    // momentarily flip `botRunning` to a stale/incorrect value and this
    // coroutine would silently `return@launch` right there: no further
    // messages, no settlement, no cleanup — the round just dies mid-betting
    // with no visible reason, sometimes not even reaching "Calculating
    // result...". A fresh Firestore read confirms whether the round is
    // ACTUALLY stopped before actually giving up, same principle as the
    // one-time controller-claim check already does above.
    suspend fun isRoundStillMine(): Boolean {
        if (botRunning) return true
        // Retry the fresh read a few times before concluding the round is
        // really gone — a single transient network blip at exactly the
        // wrong moment used to be enough to kill an otherwise-fine round
        // (the read itself failing was treated the same as "confirmed
        // stopped"). Three attempts with a short gap gives a brief dropout
        // a chance to recover instead of ending the round over it.
        repeat(3) { attempt ->
            val freshCheck = try {
                roomGameRef.get().awaitTask()
            } catch (e: Exception) {
                if (attempt < 2) {
                    delay(700L)
                    return@repeat
                }
                return false
            }
            return freshCheck.getBoolean("botRunning") == true &&
                    freshCheck.getString("controllerUid") == currentUid
        }
        return false
    }

    LaunchedEffect(localRoundRequest) {
        if (localRoundRequest == 0 || currentUid == null) return@LaunchedEffect

        // IMPORTANT: run the actual bot round in an app-level scope.
        // FullRoomPage is disposed when the user swipes to another room, but
        // the Luxury Bot round must continue and publish its result.
        luxuryBotScope.launch {

            // The Room composable can be recreated when switching rooms. Do not replay
            // the same start request and accidentally reset an already-running round.
            if (processedRoundRequest == localRoundRequest) return@launch

            // Verify against a FRESH direct read here instead of the reactive
            // controllerUid/botRunning state vars. Those vars are also being
            // written, at the same time, by the room_game snapshot listener
            // (DisposableEffect above) — if that listener's callback happens
            // to fire between the round being claimed and this coroutine
            // actually running, it could momentarily overwrite them and make
            // this check fail even though the claim genuinely succeeded. That
            // silently killed the ENTIRE round right here — before the "is
            // OPEN" message and before the round ever progresses — which is
            // exactly the "no start message, round never finishes" symptom.
            // Retries a few times before giving up, same reasoning as
            // isRoundStillMine() below — a single transient network blip
            // right at the worst possible moment used to be enough to kill
            // the round before it even started.
            if (session.luxuryClaimVerified) {
                // The startLuxuryRound answer already proved this phone is the controller.
                session.luxuryClaimVerified = false
            } else {
                var freshGameSnap: com.google.firebase.firestore.DocumentSnapshot? = null
                for (attempt in 0..2) {
                    freshGameSnap = try {
                        roomGameRef.get().awaitTask()
                    } catch (readError: Exception) {
                        android.util.Log.e("LUXURY_ROUND", "Could not verify controller claim (attempt $attempt): ${readError.message}", readError)
                        if (attempt < 2) delay(700L)
                        null
                    }
                    if (freshGameSnap != null) break
                }
                if (freshGameSnap == null) return@launch
                if (freshGameSnap.getString("controllerUid") != currentUid ||
                    freshGameSnap.getBoolean("botRunning") != true
                ) {
                    return@launch
                }
            }
            processedRoundRequest = localRoundRequest

            try {
                botRunning = true
                phase = "BETTING"
                val roundStart = serverNowMs()
                val serverEnd = session.luxuryServerEndsAt
                session.luxuryServerEndsAt = 0L
                // The server's closing time when it is known and still in the future (normal
                // case); otherwise 40 s from now, as before.
                val roundEnd = if (serverEnd > roundStart) serverEnd else roundStart + 40_000L
                bettingEndsAt = roundEnd
                secondsLeft = ((roundEnd - roundStart + 999L) / 1000L).toInt().coerceIn(1, 40)
                bets = emptyMap()
                rollingText = "🎲 🎲 🎲"
                liveBetMessage = null
                roomGameRef.set(
                    mapOf(
                        "botRunning" to true,
                        "phase" to "BETTING",
                        "secondsLeft" to 40,
                        "bettingEndsAt" to roundEnd,
                        "bets" to emptyMap<String, Int>(),
                        "rollingText" to "🎲 🎲 🎲",
                        "liveBetMessage" to null,
                        "controllerUid" to currentUid,
                        "roundNumber" to roundNumber
                    )
                )
                updatePresenceActivity("🎮 Luxury Bot • Hosting")

                appendChatMessage(
                    """
$botName: $botName is OPEN! Place your bids in 40 seconds!
Type: !b [character] [amount]
Min: 100 coins | Max: 12000 coins
Characters: 🕵️ Chor   🥷 Dakat   👮 Police
👨 Babu   🧑‍🌾 Krishok   💰 Mohajon
""".trimIndent()
                )

                // Wait for the same absolute deadline used by every client.
                // Time is the authoritative signal here, not the local
                // `botRunning` reactive var — that var can flicker false for a
                // moment due to the concurrent snapshot listener without the
                // round having actually been stopped, which used to end
                // betting early. If it looks like the round stopped, confirm
                // with a fresh read before actually breaking early; otherwise
                // keep waiting out the real deadline.
                while (serverNowMs() < roundEnd) {
                    if (!botRunning && !isRoundStillMine()) break
                    delay(250L)
                }

                if (!isRoundStillMine()) return@launch

                secondsLeft = 0

                phase = "CALCULATING"
                secondsLeft = 0
                roomGameRef.update("phase", "CALCULATING", "secondsLeft", 0)
                appendChatMessage("$botName: Calculating result... Please wait!")
                delay(1400)

                if (!isRoundStillMine()) return@launch

                phase = "ROLLING"
                roomGameRef.update("phase", "ROLLING")
                // The rolling animation is drawn locally on EVERY device (the
                // ROLLING effect above). This used to write "rollingText" to the
                // database every 180ms — 18 writes that every player then had to
                // download, which made the animation stutter on slow networks.
                repeat(18) {
                    if (!isRoundStillMine()) return@launch
                    delay(180)
                }

                if (!isRoundStillMine()) return@launch

                // -------------------------------------------------------------
                // SECURE SERVER-SIDE SETTLEMENT
                // The client no longer calculates or credits payouts. Cloud Functions
                // reads the authoritative bets, generates the result, and credits each
                // winner exactly once.
                // -------------------------------------------------------------
                val settlement = try {
                    migFunctions()
                        .getHttpsCallable("settleLuxuryRound")
                        .apply { setTimeout(120, java.util.concurrent.TimeUnit.SECONDS) }
                        .call(mapOf(
                            "roomId" to roomName,
                            "roundNumber" to roundNumber
                        ))
                        .awaitTask()
                } catch (error: Exception) {
                    android.util.Log.e("MIG_BETTING", "settleLuxuryRound failed for room=$roomName round=$roundNumber: ${error.message}", error)
                    // With the multi-device rescue watcher and the server-side
                    // autoSettleLuxuryRound Cloud Task now ALSO able to settle a
                    // round, this device's own normal-flow attempt can legitimately
                    // lose that race — by the time this call reaches the server,
                    // someone else has already moved the round past
                    // BETTING/ROLLING/CALCULATING, and the server correctly
                    // rejects this as "not ready to settle". That is a benign,
                    // expected outcome — the round DID settle successfully, just
                    // via a different path — not a real failure, so it shouldn't
                    // alarm the user with "contact Admin Staff" when nothing is
                    // actually wrong.
                    //
                    // Checking the error CODE alone (failed-precondition) turned
                    // out not to catch every case this can show up as, so this
                    // now does a fresh, authoritative check instead: read the
                    // room's current phase directly. If it's already IDLE or
                    // RESULT, the round demonstrably did complete — regardless
                    // of which specific error this call happened to fail with —
                    // and the alarming message is suppressed. Only a genuine
                    // failure, where the round is confirmed NOT to have
                    // resolved, still shows it.
                    val stillUnresolved = try {
                        val freshPhase = roomGameRef.get().awaitTask().getString("phase")
                        freshPhase != "IDLE" && freshPhase != "RESULT"
                    } catch (checkError: Exception) {
                        // Couldn't verify either way — err on the side of not
                        // alarming the user over what's very likely the same
                        // benign race, rather than risk a false alarm.
                        false
                    }
                    if (!stillUnresolved) {
                        return@launch
                    }
                    appendChatMessage("$botName: Could not settle this round. Please contact Admin Staff.")
                    return@launch
                }

                // THE ACTUAL ROOT CAUSE of an intermittent, confirmed-via-server-logs
                // bug: settleLuxuryRound does not always THROW when another path
                // (the server's own autoSettleLuxuryRound Cloud Task, or the
                // multi-device rescue watcher) has already settled this exact
                // round first — it can return NORMALLY with duplicate=true,
                // result=<the real, correct result>, but payouts=[] (empty,
                // deliberately, since the real payout crediting already happened
                // elsewhere). Every log-verified incident of "the correct Result
                // appeared, then moments later got silently replaced by a WRONG
                // one showing no winner" traced back to exactly this: this code
                // used to have NO check for `duplicate` here at all, so it fell
                // straight through to building its OWN "Result" message from
                // whatever it got back — including this empty payouts list —
                // and posted that using the SAME deterministic message id,
                // overwriting the correct, already-posted result with an
                // incorrect "No winning bet was placed" a few hundred
                // milliseconds later. Firebase Cloud Functions Logs Explorer
                // confirmed autoSettleLuxuryRound and this device's own
                // settleLuxuryRound call genuinely running concurrently for the
                // same round on three separate occasions — this is not
                // hypothetical. If this response says duplicate, the round is
                // ALREADY fully handled (result posted, commissions finalized)
                // by whoever got there first; this device has nothing further
                // to do.
                @Suppress("UNCHECKED_CAST")
                if ((settlement.getData() as? Map<String, Any?>)?.get("duplicate") == true) {
                    return@launch
                }

                // One completed round = one Mentor/Merchant commission activity per
                // tagged user. This runs in the background: the result message
                // below used to wait for it, and with 20+ bettors that meant many
                // seconds of "Calculating..." before anyone saw the result. The
                // server call is safe to run alongside (it claims the round's
                // commission record once and only works once the round is
                // settled, which it now is).
                val commissionRound = roundNumber
                val commissionRoom = roomName
                luxuryBotScope.launch {
                    try {
                        migFunctions()
                            .getHttpsCallable("finalizeLuxuryRoundCommissions")
                            .apply { setTimeout(120, java.util.concurrent.TimeUnit.SECONDS) }
                            .call(mapOf(
                                "roomId" to commissionRoom,
                                "roundNumber" to commissionRound
                            ))
                            .awaitTask()
                    } catch (commissionError: Exception) {
                        android.util.Log.e(
                            "MIG_EARNINGS",
                            "finalizeLuxuryRoundCommissions failed for room=$commissionRoom round=$commissionRound: ${commissionError.message}",
                            commissionError
                        )
                        appendChatMessage("$botName: Earnings aggregation could not be finalized. Please contact Admin Staff.")
                    }
                }

                @Suppress("UNCHECKED_CAST")
                val settlementData = settlement.getData() as? Map<String, Any?> ?: emptyMap()
                @Suppress("UNCHECKED_CAST")
                val resultRaw = settlementData["result"] as? List<Map<String, Any?>> ?: emptyList()
                val result = resultRaw.mapNotNull { item ->
                    val character = item["character"] as? String
                    val multiplier = (item["multiplier"] as? Number)?.toInt()
                    if (character != null && multiplier != null) character to multiplier else null
                }
                val resultText = result.joinToString(" | ") { pair -> "${pair.first} ${pair.second}x" }
                rollingText = result.joinToString("  ") { it.first.substringBefore(" ") }
                phase = "RESULT"

                @Suppress("UNCHECKED_CAST")
                val payoutRaw = settlementData["payouts"] as? List<Map<String, Any?>> ?: emptyList()
                val payoutLines = buildString {
                    val grouped = payoutRaw.groupBy { it["uid"] as? String ?: "" }
                    grouped.values.forEach { group ->
                        val name = group.firstOrNull()?.get("username") as? String
                        if (!name.isNullOrBlank()) append(name).append("\n")
                        group.forEachIndexed { index, item ->
                            val character = item["character"] as? String ?: return@forEachIndexed
                            val betAmount = (item["betAmount"] as? Number)?.toLong() ?: 0L
                            val winAmount = (item["amount"] as? Number)?.toLong() ?: 0L
                            append("${index + 1}. ${character.substringAfter(" ")}  | Bet: $betAmount | Won: $winAmount coins\n")
                        }
                        append("\n")
                    }
                }.trim()

                val resultMessage = if (payoutLines.isNotBlank()) {
                    "$botName: Result\n$resultText\n$payoutLines"
                } else {
                    "$botName: Result\n$resultText\nNo winning bet was placed."
                }
                liveBetMessage = null
                phase = "RESULT"
                appendLuxuryRoundMessage(resultMessage, "luxury_result_$roundNumber")
                roomGameRef.update("phase", "RESULT", "liveBetMessage", null, "result", result)

                // Game Over is ALWAYS appended after RESULT.
                liveBetMessage = null
                appendLuxuryRoundMessage(
                    "$botName: Game over. Type !start to start a new round.",
                    "luxury_gameover_$roundNumber"
                )
                botRunning = false
                phase = "IDLE"
                roomGameRef.update(
                    "botRunning", false,
                    "phase", "IDLE",
                    "secondsLeft", 0,
                    "bettingEndsAt", 0L,
                    "liveBetMessage", null,
                    "controllerUid", null,
                    "bets", emptyMap<String, Int>()
                )
            } catch (roundError: Exception) {
                // Whatever failed here, the round must not just sit frozen
                // forever with bettors' coins deducted and no message. Log
                // it for diagnosis, tell the room what happened, and reset
                // immediately instead of leaving this for the ~1-minute
                // server-side settleStuckLuxuryBotRounds safety net to
                // eventually notice.
                android.util.Log.e(
                    "LUXURY_ROUND",
                    "Luxury Bot round crashed for round=$roundNumber: ${roundError.message}",
                    roundError
                )
                appendLocalChatMessage("$botName: This round hit an error and could not finish. Type !start to try again.")
                botRunning = false
                phase = "IDLE"
                liveBetMessage = null
                roomGameRef.update(
                    "botRunning", false,
                    "phase", "IDLE",
                    "secondsLeft", 0,
                    "bettingEndsAt", 0L,
                    "liveBetMessage", null,
                    "controllerUid", null,
                    "bets", emptyMap<String, Int>()
                )
            }
        } // luxuryBotScope.launch
    } // LaunchedEffect(localRoundRequest)

    // SECURITY FIX: betting now goes through the "placeLuxuryBotBet" Cloud
    // Function instead of a client-run Firestore transaction. The previous
    // version read/checked/wrote "balance" entirely in app code — since Firestore
    // rules must allow a signed-in user to write their own "balance" field for
    // this to work at all, a modified client could skip straight to
    // `firestore.collection("users").document(uid).update("balance", 999999999)`
    // and bypass every check here (insufficient-coins, round validity, bet caps).
    // A Cloud Function using the Admin SDK is the only place this can be
    // enforced safely, because Firestore rules alone cannot express "only
    // decrease your own balance by exactly the wager amount, and only during
    // an active BETTING phase of the current round."
    // NOTE: this requires the project to be on the Firebase Blaze (pay-as-you-go)
    // plan, since Cloud Functions cannot deploy on the free Spark plan. See
    // functions/index.js: placeLuxuryBotBet for the server-side logic.
    val luxuryBotFunctions = remember { migFunctions() }
    // How many bets are on their way to the server right now (drives the
    // "Sending bet…" hint) and the last bet placed (drives the ↻ and ×2 chips).
    var betsInFlight by remember { mutableIntStateOf(0) }
    var lastBetCharacter by remember(roomName) { mutableStateOf<String?>(null) }
    var lastBetAmount by remember(roomName) { mutableIntStateOf(0) }
    // Taps after the deadline used to print one "Bet rejected. Betting is closed." each —
    // a row of them. Now at most one every few seconds.
    var lastClosedNoticeAt by remember(roomName) { mutableLongStateOf(0L) }
    fun placeBet(character: String, amount: Int = selectedBetAmount) {
        if (!isPhantomOfficialRoom) {
            appendLocalChatMessage("$botName: Betting is available only in 👻 Luxury Bot Official.")
            return
        }
        // NOTE: this used to silently drop the tap when the local countdown
        // (phone clock vs the server's deadline) read 0. A phone whose clock
        // runs ahead of the server saw 0 from the very first second and could
        // NEVER bet, with no message. The server is the only real judge of
        // "is betting still open" (placeLuxuryBotBet answers "Betting is
        // closed" when it isn't), so the tap is always sent.
        // Rate limit: at most one bet per second per user. lastBetAt existed
        // as a state var before but was never actually checked anywhere —
        // nothing stopped rapid double-tapping from placing far more bets
        // than "one per second" during the 40-second window (e.g. 87 bets
        // in 40 seconds instead of at most ~40).
        val now = System.currentTimeMillis()
        if (now - lastBetAt < 1000L) {
            return
        }
        lastBetAt = now
        // Do NOT reject here using local botRunning/phase. Another user's START
        // changes Firestore first, and this device may receive that snapshot a
        // moment later. The Cloud Function is the authoritative check for the
        // live round, so every signed-in user can place a bet.
        if (amount !in 100..12000) {
            appendLocalChatMessage("$botName: Bet amount must be 100–12000 coins.")
            return
        }

        val uid = auth.currentUser?.uid ?: run {
            appendLocalChatMessage("$botName: Please log in again before betting.")
            return
        }

        val expectedRound = roundNumber
        val operationId = UUID.randomUUID().toString()
        updatePresenceActivity("🎮 Luxury Bot • $character")
        lastBetCharacter = character
        lastBetAmount = amount
        betsInFlight += 1
        // Show the bet in the box RIGHT NOW (highlight + amount); the server's answer confirms
        // it a moment later, or it is taken back out below.
        optimisticBetTotals = optimisticBetTotals + (
                character to (maxOf(optimisticBetTotals[character] ?: 0, myBetAmounts[character] ?: 0) + amount)
                )

        luxuryBotFunctions.getHttpsCallable("placeLuxuryBotBet")
            .apply { setTimeout(90, java.util.concurrent.TimeUnit.SECONDS) }
            .call(
                mapOf(
                    "roomGamePath" to roomGameRef.path,
                    "character" to character,
                    "amount" to amount,
                    "expectedRound" to expectedRound,
                    "operationId" to operationId
                )
            )
            .addOnSuccessListener { result ->
                betsInFlight = (betsInFlight - 1).coerceAtLeast(0)
                currentUid?.let { awardUserXp(db, it, 3L, "luxury_bot_bet", 15_000L) }
                @Suppress("UNCHECKED_CAST")
                val data = result.data as? Map<String, Any?> ?: emptyMap()
                val newBalance = (data["balance"] as? Number)?.toLong()
                val totalBet = (data["totalBet"] as? Number)?.toLong()
                // Confirmed by the server: this character's total is now exactly this. (Totals
                // only ever grow, so an older answer arriving late can never lower the box.)
                if (totalBet != null) {
                    myBetAmounts = myBetAmounts + (character to maxOf(myBetAmounts[character] ?: 0, totalBet.toInt()))
                    myBetCharacters = myBetCharacters + character
                }

                // The bet box total and myBetCharacters are NOT set here anymore.
                // They're now derived directly from this bet's own confirmation
                // message the instant THAT message becomes visible (see the
                // display-queue's own-bet fast-release branch, which reads the
                // same message document's personalBets field) — reading the
                // amount off of the exact thing on screen, rather than from a
                // separately-timed source that happened to arrive first, is
                // what makes it impossible for the box and the confirmation
                // text to ever disagree: there is only one place either of them
                // is ever set from.
                liveBetMessage = null
            }.addOnFailureListener { error ->
                betsInFlight = (betsInFlight - 1).coerceAtLeast(0)
                liveBetMessage = null
                // The server did not take this bet: take it back out of the box.
                run {
                    val backedOut = (optimisticBetTotals[character] ?: 0) - amount
                    optimisticBetTotals =
                        if (backedOut > (myBetAmounts[character] ?: 0)) optimisticBetTotals + (character to backedOut)
                        else optimisticBetTotals - character
                }
                val functionsError = error as? com.google.firebase.functions.FirebaseFunctionsException
                val detail = (functionsError?.details?.toString()?.takeIf { it.isNotBlank() }
                    ?: error.message)?.trim().orEmpty()
                val code = functionsError?.code?.name.orEmpty()
                android.util.Log.e("LUXURY_BET", "placeLuxuryBotBet failed: code=$code detail=$detail", error)
                // Server-side cooldown (see placeLuxuryBotBet's lastBetAt
                // check) — an expected, benign rejection when bets land too
                // close together, not a sign anything is actually wrong, so it
                // doesn't get the alarming "Bet rejected" treatment other
                // failures below do.
                if (detail.contains("Betting too fast", ignoreCase = true)) {
                    return@addOnFailureListener
                }
                if (detail.contains("Betting is closed", ignoreCase = true)) {
                    val closedNow = System.currentTimeMillis()
                    if (closedNow - lastClosedNoticeAt < 8_000L) return@addOnFailureListener
                    lastClosedNoticeAt = closedNow
                }
                val readable = when {
                    detail.contains("Insufficient coins", ignoreCase = true) ->
                        "Insufficient coins."
                    detail.contains("Betting is closed", ignoreCase = true) ->
                        "Betting is closed."
                    detail.contains("Round changed", ignoreCase = true) ->
                        "Round changed. Please try again."
                    code.contains("PERMISSION_DENIED", ignoreCase = true) ||
                            detail.contains("PERMISSION_DENIED", ignoreCase = true) ->
                        "Permission denied. Please update Firestore Rules."
                    code.contains("ABORTED", ignoreCase = true) ->
                        "Server is busy. Please try again."
                    // A bare status word with no real message means the server
                    // (or the Cloud Functions platform itself) stripped the
                    // detail before it reached us — show something the user can
                    // act on instead of the cryptic code name.
                    detail.equals("INTERNAL", ignoreCase = true) ||
                            detail.equals("UNKNOWN", ignoreCase = true) ->
                        "Server error. Please try again in a moment."
                    detail.isNotBlank() -> detail
                    else -> "Bet could not be placed."
                }
                appendLocalChatMessage("$botName: Bet rejected. $readable")
            }
    }

    fun targetUserDoc(targetUsername: String) =
        appDb.collection("room_moderation")
            .document(roomName)
            .collection("users")
            .document(targetUsername.trim().lowercase(Locale.getDefault()))

    fun findAndRemovePresence(targetUsername: String) {
        appDb.collection("room_presence")
            .document(roomName)
            .collection("users")
            .whereEqualTo("username", targetUsername.trim())
            .get()
            .addOnSuccessListener { snap ->
                snap.documents.forEach { it.reference.delete() }
            }
    }

    // Finds ONE user by name: exact username first, then the same name in any
    // upper/lower case (usernameLower). The commands below (/ban, /kick, /mod,
    // friend requests …) used to download EVERY user document in the app just
    // to find one name — thousands of reads each time, and slower and slower
    // as the app grows.
    fun findUserByName(name: String): com.google.android.gms.tasks.Task<com.google.firebase.firestore.DocumentSnapshot?> {
        val clean = name.trim()
        val usersRef = appDb.collection("profiles")
        return usersRef.whereEqualTo("username", clean).limit(1).get()
            .continueWithTask { exact ->
                val hit = exact.result.documents.firstOrNull()
                if (hit != null) {
                    com.google.android.gms.tasks.Tasks.forResult<com.google.firebase.firestore.DocumentSnapshot?>(hit)
                } else {
                    usersRef.whereEqualTo("usernameLower", clean.lowercase(Locale.getDefault())).limit(1).get()
                        .continueWithTask { lower ->
                            val hit2 = if (lower.isSuccessful) lower.result.documents.firstOrNull() else null
                            if (hit2 != null) com.google.android.gms.tasks.Tasks.forResult<com.google.firebase.firestore.DocumentSnapshot?>(hit2)
                            else {
                                // 🔒 not in the public copy yet (not copied / not deployed): the old
                                // users list, while it can still be read — never a false "not found"
                                val users = appDb.collection("users")
                                users.whereEqualTo("username", clean).limit(1).get().continueWithTask { u ->
                                    val h = if (u.isSuccessful) u.result.documents.firstOrNull() else null
                                    if (h != null) com.google.android.gms.tasks.Tasks.forResult<com.google.firebase.firestore.DocumentSnapshot?>(h)
                                    else users.whereEqualTo("usernameLower", clean.lowercase(Locale.getDefault())).limit(1).get()
                                        .continueWith { l -> if (l.isSuccessful) l.result.documents.firstOrNull() else null }
                                }
                            }
                        }
                }
            }
    }

    fun setUserModeration(targetUsername: String, muted: Boolean? = null, banned: Boolean? = null) {
        if (targetUsername.isBlank()) return
        findUserByName(targetUsername)
            .addOnSuccessListener { targetDoc ->
                if (targetDoc == null) {
                    appendLocalChatMessage("$roomName: User not found: ${targetUsername.trim()}")
                    return@addOnSuccessListener
                }
                val targetUid = targetDoc.id
                val resolvedName = targetDoc.getString("username")?.trim().orEmpty().ifBlank { targetUsername.trim() }
                levelOfDoc(targetDoc)?.let { lookedUpLevels[resolvedName.lowercase(Locale.getDefault())] = it }
                val data = mutableMapOf<String, Any>(
                    "uid" to targetUid,
                    "username" to resolvedName,
                    "updatedBy" to modName,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                muted?.let { data["muted"] = it }
                banned?.let { data["banned"] = it }

                targetUserDoc(resolvedName).set(data, com.google.firebase.firestore.SetOptions.merge())
                    .addOnSuccessListener {
                        when {
                            banned == true -> {
                                appendColoredSystemMessage(
                                    "${modTag(resolvedName, targetUid)} has been banned by administrator",
                                    "red"
                                )
                                findAndRemovePresence(targetUsername)
                            }
                            banned == false -> {
                                appendColoredSystemMessage(
                                    "${modTag(resolvedName, targetUid)} has been unbanned by administrator",
                                    "green"
                                )
                            }
                            muted == true -> appendColoredSystemMessage("${modTag(resolvedName, targetUid)} has been muted by ${byMod()}", "red")
                            muted == false -> appendColoredSystemMessage("${modTag(resolvedName, targetUid)} has been unmuted by ${byMod()}", "green")
                        }
                    }
                    .addOnFailureListener { e ->
                        appendLocalChatMessage("$roomName: Moderation failed. ${e.localizedMessage ?: "Permission denied."}")
                    }
            }

    }
    fun kickUser(targetUsername: String) {
        if (!isRoomAdmin && !isRoomMod) return
        if (targetUsername.isBlank()) return
        // 🛡 private room: admin / staff can't kick its Owner, Super Mods or Mods (the rules too)
        if (roomIsUserRoom && privateTargetProtected(targetUsername)) {
            appendLocalChatMessage("$roomName: You cannot kick ${targetUsername.trim()}.")
            return
        }
        findUserByName(targetUsername)
            .addOnSuccessListener { targetDoc ->
                if (targetDoc == null) {
                    appendLocalChatMessage("$roomName: User not found: ${targetUsername.trim()}")
                    return@addOnSuccessListener
                }
                val resolvedName = targetDoc.getString("username")?.trim().orEmpty().ifBlank { targetUsername.trim() }
                // 🛡 the name + level is worked out BEFORE the kick: the kicked phone takes
                // its own spot out at once, and the level used to go with it
                levelOfDoc(targetDoc)?.let { lookedUpLevels[resolvedName.lowercase(Locale.getDefault())] = it }
                val who = modTag(resolvedName, targetDoc.id)
                targetUserDoc(resolvedName).set(
                    mapOf(
                        "uid" to targetDoc.id,
                        "username" to resolvedName,
                        "kicked" to true,
                        "bumped" to false,
                        // 👢 can't come back in for 30 minutes (the rules check it)
                        "kickedAt" to FieldValue.serverTimestamp(),
                        "updatedBy" to modName,
                        "updatedAt" to FieldValue.serverTimestamp()
                    ),
                    com.google.firebase.firestore.SetOptions.merge()
                ).addOnSuccessListener {
                    findAndRemovePresence(resolvedName)
                    appendColoredSystemMessage("$who has been kicked by ${byMod(official = true)}", "red")
                }.addOnFailureListener { e ->
                    appendLocalChatMessage("$roomName: Kick failed. ${e.localizedMessage ?: "Permission denied."}")
                }
            }
            .addOnFailureListener { e ->
                appendLocalChatMessage("$roomName: User lookup failed. ${e.localizedMessage ?: "Please try again."}")
            }
    }

    // ---- Private room: kick / ban / unban / moderators / settings ----

    // Who can NOT be kicked or banned by this person: themselves, the owner, the app's own
    // admin/staff; Super Mods only by the owner; Mods only by the owner / a Super Mod.
    fun privateTargetProtected(targetName: String): Boolean {
        val key = targetName.trim().lowercase(Locale.getDefault())
        val appRole = roomUserRoles[key].orEmpty()
        if (!roomIsUserRoom) {
            // Public room: never yourself or the owner (migwith); admins / staff only
            // by admins / staff.
            return targetName.trim().equals(username, ignoreCase = true) ||
                    isMainFounderName(key) ||
                    key == roomOwnerName.trim().lowercase(Locale.getDefault()) ||
                    (!isAppStaffHere &&
                            appRole in setOf("admin", "administrator", "superadmin", "staff", "owner", "ceo")) ||
                    // a public room's mod never acts on another mod of the room
                    (isPublicRoomMod && key in roomModerators)
        }
        return targetName.trim().equals(username, ignoreCase = true) ||
                targetName.trim().equals(roomOwnerName, ignoreCase = true) ||
                appRole in setOf("admin", "administrator", "superadmin", "staff", "owner", "ceo") ||
                // 🛡 admin / staff can't kick, ban or remove the room's Super Mods and Mods:
                // only the room's Owner (Super Mods) and the Owner / a Super Mod (Mods)
                (key in roomSuperMods && !isThisRoomOwner) ||
                (key in roomModerators && !(isThisRoomOwner || isPrivateSuperMod))
    }

    // Finds a person by name: from the room's presence list when they are here, otherwise
    // from their user record (needed to ban / unban / make someone a mod who is not in
    // the room right now).
    fun lookupRoomTarget(targetName: String, onFound: (String, String) -> Unit) {
        val clean = targetName.trim()
        if (clean.isBlank()) return
        val row = roomPresenceRows.firstOrNull { it.name.equals(clean, ignoreCase = true) }
        if (row != null) {
            onFound(row.uid, row.name)
            return
        }
        fun handleFound(found: com.google.firebase.firestore.DocumentSnapshot) {
            levelOfDoc(found)?.let { lv ->
                found.getString("username")?.trim()?.ifBlank { null }?.let { lookedUpLevels[it.lowercase(Locale.getDefault())] = lv }
            }
            onFound(found.id, found.getString("username")?.trim().orEmpty().ifBlank { clean })
        }
        profileFind("usernameLower", clean.lowercase(Locale.getDefault()))
            .addOnSuccessListener { snap ->
                val found = snap.documents.firstOrNull()
                if (found != null) {
                    handleFound(found)
                } else {
                    // Older accounts may not have "usernameLower" yet: try the exact name.
                    profileFind("username", clean)
                        .addOnSuccessListener { exact ->
                            val exactDoc = exact.documents.firstOrNull()
                            if (exactDoc == null) {
                                appendLocalChatMessage("$roomName: User not found: $clean")
                            } else {
                                handleFound(exactDoc)
                            }
                        }
                        .addOnFailureListener { e ->
                            appendLocalChatMessage("$roomName: User lookup failed. ${e.localizedMessage ?: "Please try again."}")
                        }
                }
            }
            .addOnFailureListener { e ->
                appendLocalChatMessage("$roomName: User lookup failed. ${e.localizedMessage ?: "Please try again."}")
            }
    }

    // Public Kick: start a vote against somebody, or add your vote to the running one.
    // The 5-votes-in-60-seconds rule is decided on the server (voteKick function).
    fun callVoteKick(action: String, targetName: String) {
        val resolved = roomUsernames.firstOrNull { it.equals(targetName.trim(), ignoreCase = true) }
            ?: targetName.trim()
        luxuryBotScope.launch {
            val outcome = runCatching {
                migFunctions()
                    .getHttpsCallable("voteKick")
                    .call(mapOf("roomId" to roomName, "action" to action, "target" to resolved))
                    .awaitTask()
            }
            outcome.onFailure { e ->
                if (action != "finalize") {
                    appendLocalChatMessage("🗳️ ${e.localizedMessage ?: "Could not send your vote."}")
                }
            }
        }
    }

    fun kickPrivateRoomUser(targetName: String) {
        if (!canKickHere) return
        if (privateTargetProtected(targetName)) {
            appendLocalChatMessage("$roomName: You cannot kick ${targetName.trim()}.")
            return
        }
        val row = roomPresenceRows.firstOrNull { it.name.equals(targetName.trim(), ignoreCase = true) }
        if (row == null) {
            appendLocalChatMessage("$roomName: ${targetName.trim()} is not in this room.")
            return
        }
        // 🛡 name + level BEFORE the kick (the kicked phone removes its spot at once)
        val who = modTag(row.name, row.uid)
        targetUserDoc(row.name).set(
            mapOf(
                "uid" to row.uid,
                "username" to row.name,
                "kicked" to true,
                "bumped" to false,
                // 👢 can't come back in for 30 minutes (the rules check it)
                "kickedAt" to FieldValue.serverTimestamp(),
                "updatedBy" to modName,
                "updatedAt" to FieldValue.serverTimestamp()
            ),
            com.google.firebase.firestore.SetOptions.merge()
        ).addOnSuccessListener {
            findAndRemovePresence(row.name)
            appendColoredSystemMessage("$who has been kicked by ${byMod()}", "red")
        }.addOnFailureListener { e ->
            appendLocalChatMessage("$roomName: Kick failed. ${e.localizedMessage ?: "Permission denied."}")
        }
    }

    // 👋 /bump: out of the room like a kick, but they may come straight back in
    // (no kickedAt, so no 30-minute wait). The same people as /kick can do it.
    fun bumpUser(targetName: String) {
        val allowed = if (roomIsUserRoom) canKickHere else (isRoomAdmin || isRoomMod || isPublicRoomMod)
        if (!allowed) {
            appendLocalChatMessage("$roomName: You cannot bump in this room.")
            return
        }
        if (privateTargetProtected(targetName)) {
            appendLocalChatMessage("$roomName: You cannot bump ${targetName.trim()}.")
            return
        }
        val row = roomPresenceRows.firstOrNull { it.name.equals(targetName.trim(), ignoreCase = true) }
        if (row == null) {
            appendLocalChatMessage("$roomName: ${targetName.trim()} is not in this room.")
            return
        }
        val who = modTag(row.name, row.uid)
        targetUserDoc(row.name).set(
            mapOf(
                "uid" to row.uid,
                "username" to row.name,
                "kicked" to true,
                "bumped" to true,
                "updatedBy" to modName,
                "updatedAt" to FieldValue.serverTimestamp()
            ),
            com.google.firebase.firestore.SetOptions.merge()
        ).addOnSuccessListener {
            findAndRemovePresence(row.name)
            appendColoredSystemMessage("$who has been bumped by ${byMod()}", "red")
        }.addOnFailureListener { e ->
            appendLocalChatMessage("$roomName: Bump failed. ${e.localizedMessage ?: "Permission denied."}")
        }
    }

    fun banPrivateRoomUser(targetName: String, ban: Boolean) {
        if (!canModeratePrivate) return
        if (ban && privateTargetProtected(targetName)) {
            appendLocalChatMessage("$roomName: You cannot ban ${targetName.trim()}.")
            return
        }
        lookupRoomTarget(targetName) { targetUid, resolvedName ->
            targetUserDoc(resolvedName).set(
                mapOf(
                    "uid" to targetUid,
                    "username" to resolvedName,
                    "banned" to ban,
                    "updatedBy" to modName,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                com.google.firebase.firestore.SetOptions.merge()
            ).addOnSuccessListener {
                val who = modTag(resolvedName, targetUid)
                if (ban) {
                    findAndRemovePresence(resolvedName)
                    appendColoredSystemMessage("$who has been banned by ${byMod()}", "red")
                } else {
                    appendColoredSystemMessage("$who has been unbanned by ${byMod()}", "green")
                }
            }.addOnFailureListener { e ->
                appendLocalChatMessage("$roomName: Moderation failed. ${e.localizedMessage ?: "Permission denied."}")
            }
        }
    }

    // /mute, /unmute in a PRIVATE room — the owner, Super Mods and Mods (same
    // targets as ban: never the owner, miglife, app staff; a Mod not other Mods).
    fun mutePrivateRoomUser(targetName: String, mute: Boolean) {
        if (!canModerateHere) return
        if (mute && privateTargetProtected(targetName)) {
            appendLocalChatMessage("$roomName: You cannot mute ${targetName.trim()}.")
            return
        }
        lookupRoomTarget(targetName) { targetUid, resolvedName ->
            targetUserDoc(resolvedName).set(
                mapOf(
                    "uid" to targetUid,
                    "username" to resolvedName,
                    "muted" to mute,
                    "updatedBy" to modName,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                com.google.firebase.firestore.SetOptions.merge()
            ).addOnSuccessListener {
                val who = modTag(resolvedName, targetUid)
                appendColoredSystemMessage(
                    if (mute) "$who has been muted by ${byMod()}" else "$who has been unmuted by ${byMod()}",
                    if (mute) "red" else "green"
                )
            }.addOnFailureListener { e ->
                appendLocalChatMessage("$roomName: Moderation failed. ${e.localizedMessage ?: "Permission denied."}")
            }
        }
    }

    // /mod, /dmod  — Mods of THIS private room. Owner and Super Mods (and app admins).
    fun setPrivateRoomModerator(targetName: String, add: Boolean) {
        if (!canManagePrivateRoom) {
            appendLocalChatMessage("$roomName: Only the room owner or a Super Mod can do that.")
            return
        }
        val clean = targetName.trim()
        val key = clean.lowercase(Locale.getDefault())
        if (key.isBlank()) return
        if (add && (clean.equals(roomOwnerName, ignoreCase = true) || key in roomSuperMods)) {
            appendLocalChatMessage("$roomName: $clean already has a higher role in this room.")
            return
        }
        val next = if (add) (roomModerators + key).distinct() else roomModerators - key
        if (next.size > 20) {
            appendLocalChatMessage("$roomName: A room can have at most 20 moderators.")
            return
        }
        lookupRoomTarget(clean) { _, resolvedName ->
            appDb.collection("rooms").document(roomName).update(
                mapOf(
                    "moderators" to next,
                    "updatedBy" to modName,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).addOnSuccessListener {
                if (add) appendColoredSystemMessage("$resolvedName is now a moderator of $roomName Chat room.", "green")
                else appendColoredSystemMessage("$resolvedName is no longer a moderator of $roomName chat room.", "red")
            }.addOnFailureListener { e ->
                appendLocalChatMessage("$roomName: Could not update moderators. ${e.localizedMessage ?: "Permission denied."}")
            }
        }
    }

    // /smod, /dsmod — Super Mods of THIS private room. Only the owner (and app admins).
    fun setPrivateRoomSuperMod(targetName: String, add: Boolean) {
        if (!canAssignSuperMod) {
            appendLocalChatMessage("$roomName: Only the room owner can make or remove a Super Mod.")
            return
        }
        val clean = targetName.trim()
        val key = clean.lowercase(Locale.getDefault())
        if (key.isBlank()) return
        if (add && clean.equals(roomOwnerName, ignoreCase = true)) {
            appendLocalChatMessage("$roomName: $clean is the owner of this room.")
            return
        }
        val nextSupers = if (add) (roomSuperMods + key).distinct() else roomSuperMods - key
        if (nextSupers.size > 10) {
            appendLocalChatMessage("$roomName: A room can have at most 10 Super Mods.")
            return
        }
        // A Super Mod is no longer listed as a plain Mod as well.
        val nextMods = if (add) roomModerators - key else roomModerators
        lookupRoomTarget(clean) { _, resolvedName ->
            appDb.collection("rooms").document(roomName).update(
                mapOf(
                    "superMods" to nextSupers,
                    "moderators" to nextMods,
                    "updatedBy" to modName,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).addOnSuccessListener {
                if (add) appendColoredSystemMessage("$resolvedName is now a super moderator of $roomName Chat room.", "green")
                else appendColoredSystemMessage("$resolvedName is no longer a super moderator of $roomName chat room.", "red")
            }.addOnFailureListener { e ->
                appendLocalChatMessage("$roomName: Could not update Super Mods. ${e.localizedMessage ?: "Permission denied."}")
            }
        }
    }

    // "Set entry level" — the lowest level allowed to enter the room (0 = anyone).
    // Public rooms: the owner (migwith), admins and staff. Private rooms: the owner,
    // its Super Mods, and the app's admins/staff.
    fun setRoomEnterLevel(level: Int) {
        val allowed = if (roomIsUserRoom) canManagePrivateRoom else (isRoomAdmin || isRoomMod)
        if (!allowed) {
            appendLocalChatMessage("$roomName: You cannot change this room's entry level.")
            return
        }
        val newLevel = level.coerceIn(0, 100)
        val data = mutableMapOf<String, Any>(
            "lockLevel" to newLevel.toLong(),
            "updatedBy" to modName,
            "updatedAt" to FieldValue.serverTimestamp()
        )
        // A public room may have no document yet; the rules want its name on creation.
        if (!roomIsUserRoom) data["name"] = roomName
        appDb.collection("rooms").document(roomName)
            .set(data, com.google.firebase.firestore.SetOptions.merge())
            .addOnSuccessListener {
                appendChatMessage(
                    if (newLevel > 0) "🔒 $modName set the entry level of this room to $newLevel."
                    else "🔓 $modName removed the entry level limit. Anyone can enter."
                )
            }
            .addOnFailureListener { e ->
                appendLocalChatMessage("$roomName: Could not set the entry level. ${e.localizedMessage ?: "Permission denied."}")
            }
    }

    fun savePrivateRoomSettings(
        newDescription: String,
        newCapacity: Long?,
        newLockLevel: Int,
        newPublicKick: Boolean,
        newAllowMedia: Boolean,
        newAllowVideo: Boolean,
        newModerators: List<String>,
        newSuperMods: List<String>
    ) {
        val allowed = if (roomIsUserRoom) canManagePrivateRoom else isRoomAdmin
        if (!allowed) return
        val updates = mutableMapOf<String, Any>(
            // Every room's description (private rooms included) may use up to 300 characters.
            "description" to newDescription.trim().take(300),
            "lockLevel" to newLockLevel.coerceIn(0, 100).toLong(),
            // Public Kick (a vote) exists only in public rooms.
            "publicKick" to (newPublicKick && !roomIsUserRoom),
            "allowMedia" to newAllowMedia,
            "allowVideo" to newAllowVideo,
            "updatedBy" to modName,
            "updatedAt" to FieldValue.serverTimestamp()
        )
        if (roomIsUserRoom) {
            val cleanSupers = newSuperMods
                .map { it.trim().lowercase(Locale.getDefault()) }
                .filter { it.isNotBlank() }
                .distinct()
                .take(10)
            updates["moderators"] = newModerators
                .map { it.trim().lowercase(Locale.getDefault()) }
                .filter { it.isNotBlank() && it !in cleanSupers }
                .distinct()
                .take(20)
            // Only the owner (or an app admin) may change the Super Mod list.
            if (canAssignSuperMod) updates["superMods"] = cleanSupers
        } else {
            // A public room may have no document yet; the rules want its name then.
            updates["name"] = roomName
        }
        val capacityEditable = !roomCapacityEnforced && (isThisRoomOwner || isRoomAdmin)
        if (newCapacity != null && capacityEditable) {
            updates["maxUsers"] = newCapacity.coerceIn(1L, 10000L)
        }
        appDb.collection("rooms").document(roomName)
            .set(updates, com.google.firebase.firestore.SetOptions.merge())
            .addOnSuccessListener {
                Toast.makeText(roomMediaContext, "Room settings saved.", Toast.LENGTH_SHORT).show()
            }
            .addOnFailureListener { e ->
                // The screen first shows the new text (Firestore applies it locally at once)
                // and then puts the old text back when the server says no — which looks
                // like the description "comes and goes". Say plainly why it was refused.
                val refused = (e as? com.google.firebase.firestore.FirebaseFirestoreException)?.code ==
                        com.google.firebase.firestore.FirebaseFirestoreException.Code.PERMISSION_DENIED
                val reason = if (refused) {
                    "the server refused it (permission denied). Publish the latest Firestore rules " +
                            "(Firebase console → Firestore → Rules → Publish) and sign in as the founder or an admin."
                } else {
                    e.localizedMessage ?: "unknown error"
                }
                Toast.makeText(roomMediaContext, "Could not save: $reason", Toast.LENGTH_LONG).show()
                appendLocalChatMessage("⚠️ Room settings were NOT saved: $reason")
            }
    }

    // "Clear Chat": empties THIS phone's view of the room (messages cannot be deleted
    // for everybody); newer messages keep arriving.
    fun clearRoomChatForMe() {
        session.roomClearedAt = session.roomNewestMessageMillis
        chatMessages = emptyList()
        chatMessageTimes = emptyList()
        chatMessageColors = emptyList()
        chatMessageTypes = emptyList()
        chatMessageImageUrls = emptyList()
        chatMessageAudioUrls = emptyList()
        chatMessageGiftNames = emptyList()
        chatMessageIds = emptyList()
        chatMessageReactions = emptyList()
    }

    // 🛡 /mod, /dmod in a PUBLIC room (miglife only): a mod of THIS room only —
    // the setPublicRoomMod Cloud Function writes rooms/{room}.moderators.
    fun setPublicRoomModerator(targetUsername: String, add: Boolean) {
        if (!isOwnerUser) return
        val clean = targetUsername.trim().removePrefix("@")
        if (clean.isBlank()) return
        if (clean.equals(username, true)) {
            appendLocalChatMessage("$roomName: You cannot change your own role.")
            return
        }
        migFunctions().getHttpsCallable("setPublicRoomMod")
            .call(mapOf("roomId" to roomName, "username" to clean, "on" to add))
            .addOnSuccessListener { res ->
                val who = ((res.getData() as? Map<*, *>)?.get("username") as? String)?.ifBlank { null } ?: clean
                val key = who.lowercase(Locale.getDefault())
                roomModerators = if (add) (roomModerators + key).distinct() else roomModerators - key
                if (add) appendColoredSystemMessage("$who is now a moderator of $roomName Chat room.", "green")
                else appendColoredSystemMessage("$who is no longer a moderator of $roomName chat room.", "red")
            }
            .addOnFailureListener { e ->
                appendLocalChatMessage("$roomName: Moderator update failed. ${e.localizedMessage ?: "Permission denied."}")
            }
    }

    // Promotes/demotes a user's global role. "staff" = moderator (mod).
    // "user" = regular member (unmod). Admin-only.
    fun setUserRole(targetUsername: String, role: String) {
        if (!isRoomAdmin) return
        if (targetUsername.isBlank()) return
        if (targetUsername.equals(username, true)) {
            appendLocalChatMessage("$roomName: You cannot change your own role.")
            return
        }
        findUserByName(targetUsername)
            .addOnSuccessListener { targetDoc ->
                if (targetDoc == null) {
                    appendLocalChatMessage("$roomName: User not found: ${targetUsername.trim()}")
                    return@addOnSuccessListener
                }
                val resolvedName = targetDoc.getString("username")?.trim().orEmpty().ifBlank { targetUsername.trim() }
                // Roles can only be changed on the server (changeManagementRole):
                // the rules refuse a phone writing "role" together with
                // updatedBy/updatedAt, so /mod and /unmod always failed before.
                migFunctions().getHttpsCallable("changeManagementRole")
                    .call(
                        mapOf(
                            "targetUid" to targetDoc.id,
                            "role" to role,
                            "operationId" to "role_" + java.util.UUID.randomUUID().toString().replace("-", "")
                        )
                    )
                    .addOnSuccessListener {
                        if (role == "staff") {
                            appendColoredSystemMessage("$resolvedName is now a moderator of $roomName Chat room.", "green")
                        } else {
                            appendColoredSystemMessage("$resolvedName is no longer a moderator of $roomName chat room.", "red")
                        }
                    }
                    .addOnFailureListener { e ->
                        appendLocalChatMessage("$roomName: Role update failed. ${e.localizedMessage ?: "Permission denied."}")
                    }
            }
            .addOnFailureListener { e ->
                appendLocalChatMessage("$roomName: User lookup failed. ${e.localizedMessage ?: "Please try again."}")
            }
    }

    fun clearRoomChat() {
        if (!isRoomAdmin) return
        // Deleting room messages is server-only (the rules refuse it from a
        // phone), so the old direct delete silently did nothing.
        migFunctions().getHttpsCallable("clearRoomChat")
            .call(mapOf("roomId" to roomName))
            .addOnSuccessListener { clearRoomChatForMe() }
            .addOnFailureListener { e ->
                appendLocalChatMessage("$roomName: Could not clear the chat. ${e.localizedMessage ?: "Please try again."}")
            }
    }

    fun setRoomSilence(enabled: Boolean) {
        if (!isRoomAdmin && !isRoomMod && !canModerateHere) return
        appDb.collection("room_moderation").document(roomName)
            .set(
                mapOf(
                    "roomId" to roomName,
                    "silenced" to enabled,
                    "updatedBy" to modName,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                com.google.firebase.firestore.SetOptions.merge()
            )
            .addOnSuccessListener {
                isRoomSilenced = enabled
                appendColoredSystemMessage(
                    if (enabled) "This chat room has been silenced by $modName. Only moderators/admins can chat in this chat room."
                    else "This chat room has been unsilenced by $modName",
                    if (enabled) "red" else "green"
                )
            }
    }

    // Locking a room blocks entry for everyone except this room's
    // admins/mods (see the lock-enforcement effect below, which kicks
    // out anyone else already inside when the room becomes locked).
    // Only room admin/mod can lock or unlock — checked here AND by
    // Firestore rules on room_moderation writes.
    fun setRoomLock(enabled: Boolean) {
        if (!isRoomAdmin && !isRoomMod && !canModerateHere) return
        appDb.collection("room_moderation").document(roomName)
            .set(
                mapOf(
                    "roomId" to roomName,
                    "locked" to enabled,
                    "lockedBy" to modName,
                    "updatedBy" to modName,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                com.google.firebase.firestore.SetOptions.merge()
            )
            .addOnSuccessListener {
                isRoomLocked = enabled
                appendColoredSystemMessage(
                    if (enabled) "This chat room has been locked by $modName. Only moderators/admins can enter/unlock this chat room."
                    else "This chat room has been unlocked by $modName",
                    if (enabled) "red" else "green"
                )
            }
    }

    // Sets or clears a persistent, room-wide announcement banner shown
    // right below "Currently in this room" to everyone in (or entering)
    // this room — /announcement <message> to set it, /announcement stop
    // to clear it. Same permission level as locking/silencing the room.
    // durationMinutes (used by /announce <message> <minutes>) schedules
    // this SAME device to clear it again once the time is up — guarded
    // against clobbering a newer announcement someone else set in the
    // meantime by re-checking the doc's own value right before clearing.
    fun setRoomAnnouncement(message: String, durationMinutes: Int? = null) {
        // 📌 Room announcement: app admin / staff, and in a PRIVATE room its
        // Owner, Super Mods and Mods.
        if (!isRoomAdmin && !isRoomMod && !canModeratePrivate) {
            appendLocalChatMessage("$username: Only the room's Owner, Super Mods, Mods or staff can set an announcement.")
            return
        }
        // 📢 one announcement at a time: a new one only after the old one is turned off
        if (message.isNotBlank() && roomAnnouncement.isNotBlank()) {
            appendLocalChatMessage("$roomName: An announcement is already on. Turn it off first with /announce off, then set the new one.")
            return
        }
        val roomModRef = appDb.collection("room_moderation").document(roomName)
        // Remember who made the announcement that is being turned off.
        val previousText = roomAnnouncement
        val previousBy = roomAnnouncementBy
        roomModRef
            .set(
                mapOf(
                    "roomId" to roomName,
                    "announcement" to message,
                    "announcementBy" to (if (message.isBlank()) "" else modName),
                    "updatedBy" to modName,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                com.google.firebase.firestore.SetOptions.merge()
            )
            .addOnSuccessListener {
                roomAnnouncement = message
                // 📢 a pink card in the chat, like the reference app (miglife):
                // "<< life has set the announcement to … >>" / "<< life has turned off the announcement made previously by life >>"
                if (message.isNotBlank()) {
                    appendChatMessage("<< $modName has set the announcement to $message >>", "announcement")
                } else if (previousText.isNotBlank()) {
                    appendChatMessage(
                        "<< $modName has turned off the announcement made previously by ${previousBy.ifBlank { modName }} >>",
                        "announcement"
                    )
                }
                if (message.isNotBlank() && durationMinutes != null && durationMinutes > 0) {
                    luxuryBotScope.launch {
                        delay(durationMinutes * 60_000L)
                        val current = runCatching { roomModRef.get().awaitTask() }.getOrNull()
                        if (current?.getString("announcement") == message) {
                            roomModRef.set(
                                mapOf(
                                    "announcement" to "",
                                    "announcementBy" to "",
                                    "updatedBy" to "system",
                                    "updatedAt" to FieldValue.serverTimestamp()
                                ),
                                com.google.firebase.firestore.SetOptions.merge()
                            )
                        }
                    }
                }
            }
            .addOnFailureListener { e ->
                appendLocalChatMessage("$roomName: Could not change the announcement. ${e.localizedMessage ?: "Please try again."}")
            }
    }

    fun saveRoomEdit() {
        if (!isRoomAdmin) return
        val max = roomMaxUsers.toLongOrNull()?.coerceIn(1L, 10000L) ?: 50L
        roomMaxUsers = max.toString()

        val roomEdit = mutableMapOf<String, Any>(
            "name" to roomName,
            "description" to roomDescription.trim(),
            "privacy" to roomPrivacy,
            "maxUsers" to max,
            "updatedBy" to modName,
            "updatedAt" to FieldValue.serverTimestamp()
        )
        // migwith set a new capacity on a level-based room: keep it, i.e. stop the
        // owner's level from resetting it later.
        if (roomCapacityEnforced && max != loadedMaxUsers) roomEdit["capacityByLevel"] = false
        appDb.collection("rooms").document(roomName)
            .set(roomEdit, com.google.firebase.firestore.SetOptions.merge())
            .addOnSuccessListener {
                showRoomEditDialog = false
                appendChatMessage("$modName updated room settings.")
            }
    }

    // /description <text> — same write saveRoomEdit() already does (only
    // the "description" field), just usable directly from chat instead
    // of opening the room-edit dialog. Same permission level.
    fun setRoomDescriptionCommand(text: String) {
        if (!isRoomAdmin) return
        val cleanDescription = text.trim().take(300)
        appDb.collection("rooms").document(roomName)
            .set(
                mapOf(
                    "description" to cleanDescription,
                    "updatedBy" to modName,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                com.google.firebase.firestore.SetOptions.merge()
            )
            .addOnSuccessListener {
                roomDescription = cleanDescription
                appendChatMessage("📝 $modName updated the room description.")
            }
    }

    // /seeddescriptions — run ONCE by an admin. Writes each public room's built-in welcome
    // text into its saved "description", so it appears (and can be edited) in
    // Room Info -> Description, exactly as it looked before. Rooms that already have a
    // description of their own are left alone.
    fun seedPublicRoomDescriptions() {
        if (!isRoomAdmin) return
        appendLocalChatMessage("📝 Writing the default description into every public room…")
        giftShowerScope.launch {
            val names = LinkedHashSet<String>()
            names.addAll(OfficialCountries)
            names.add(LOWCARD_OFFICIAL_ROOM)
            names.add(GIFT_OFFICIAL_ROOM)
            // Any other PUBLIC room that already exists in the database.
            runCatching {
                appDb.collection("rooms").whereEqualTo("privacy", "Public").get().awaitTask()
                    .documents.forEach { names.add(it.id) }
            }
            var written = 0
            var kept = 0
            var failed = 0
            var firstProblem: String? = null
            for (name in names) {
                runCatching {
                    val ref = appDb.collection("rooms").document(name)
                    // Read from the SERVER (not the phone's local copy) so we see the truth.
                    val stored = ref.get(com.google.firebase.firestore.Source.SERVER).awaitTask()
                        .getString("description").orEmpty().trim()
                    if (isAutoRoomDescription(name, stored)) {
                        val wanted = officialRoomDefaultDescription(name)
                        ref.set(
                            mapOf(
                                "name" to name,
                                "description" to wanted,
                                "updatedBy" to modName,
                                "updatedAt" to FieldValue.serverTimestamp()
                            ),
                            com.google.firebase.firestore.SetOptions.merge()
                        ).awaitTask()
                        // Confirm the server really kept it.
                        val after = ref.get(com.google.firebase.firestore.Source.SERVER).awaitTask()
                            .getString("description").orEmpty()
                        check(after == wanted) { "the server did not keep the description" }
                        true
                    } else {
                        false
                    }
                }.onSuccess { didWrite ->
                    if (didWrite) written++ else kept++
                }.onFailure { e ->
                    failed++
                    if (firstProblem == null) {
                        val refused = (e as? com.google.firebase.firestore.FirebaseFirestoreException)?.code ==
                                com.google.firebase.firestore.FirebaseFirestoreException.Code.PERMISSION_DENIED
                        firstProblem = if (refused) {
                            "$name: the server refused it (permission denied) — publish the latest Firestore rules and sign in as the founder or an admin"
                        } else {
                            "$name: ${e.localizedMessage ?: "unknown error"}"
                        }
                    }
                }
            }
            appendLocalChatMessage(
                "✅ Default description saved and confirmed on the server in $written public rooms; " +
                        "$kept already had their own" +
                        if (failed > 0) "; $failed FAILED — first problem: ${firstProblem ?: "unknown"}." else "."
            )
        }
    }

    // /broadcast posts a one-time highlighted message (see the dispatch
    // comment at its call site for how this differs from /announcement).

    // /luxconfig — founder-only, live-editable Luxury Bot sequence
    // config (setLuxuryBotSequenceConfig), no redeploy needed. Short
    // names map to the actual character strings the server expects.
    fun luxuryCharacterFullName(shortName: String): String? = when (shortName.trim().lowercase()) {
        "chor" -> "🕵️ Chor"
        "dakat" -> "🥷 Dakat"
        "police" -> "👮 Police"
        "babu" -> "👨 Babu"
        "krishok" -> "🧑‍🌾 Krishok"
        "mohajon" -> "💰 Mohajon"
        else -> null
    }

    fun handleLuxConfigCommand(clean: String) {
        if (!isOwnerUser) {
            appendLocalChatMessage("$username: Only the founder account can use /luxconfig.")
            return
        }
        val rest = clean.removePrefix("/luxconfig").trim()
        val usage = "$username: Usage:\n" +
                "/luxconfig easy chor+dakat, police+babu\n" +
                "/luxconfig medium chor+krishok\n" +
                "/luxconfig tier hard off\n" +
                "/luxconfig reset"
        if (rest.isBlank()) {
            appendLocalChatMessage(usage)
            return
        }

        fun parsePairs(text: String): List<List<String>>? {
            val pairs = mutableListOf<List<String>>()
            for (rawPair in text.split(",")) {
                val parts = rawPair.trim().split("+")
                if (parts.size != 2) return null
                val a = luxuryCharacterFullName(parts[0]) ?: return null
                val b = luxuryCharacterFullName(parts[1]) ?: return null
                pairs.add(listOf(a, b))
            }
            return pairs.ifEmpty { null }
        }

        val callData: Map<String, Any?> = when {
            rest.equals("reset", ignoreCase = true) -> mapOf(
                "easyPairs" to null, "mediumPairs" to null, "tiersEnabled" to null
            )
            rest.startsWith("easy ", ignoreCase = true) -> {
                val pairs = parsePairs(rest.removePrefix("easy ").trim())
                if (pairs == null) {
                    appendLocalChatMessage("$username: Couldn't parse those pairs. Example: chor+dakat, police+babu")
                    return
                }
                mapOf("easyPairs" to pairs)
            }
            rest.startsWith("medium ", ignoreCase = true) -> {
                val pairs = parsePairs(rest.removePrefix("medium ").trim())
                if (pairs == null) {
                    appendLocalChatMessage("$username: Couldn't parse those pairs. Example: chor+krishok, police+chor")
                    return
                }
                mapOf("mediumPairs" to pairs)
            }
            rest.startsWith("tier ", ignoreCase = true) -> {
                val tierParts = rest.removePrefix("tier ").trim().split(Regex("\\s+"))
                val validTiers = setOf("single", "easy", "medium", "hard", "trio")
                val tierName = tierParts.getOrNull(0)?.lowercase()
                val onOff = tierParts.getOrNull(1)?.lowercase()
                if (tierName == null || tierName !in validTiers || onOff !in setOf("on", "off")) {
                    appendLocalChatMessage("$username: Usage: /luxconfig tier <single|easy|medium|hard|trio> <on|off>")
                    return
                }
                mapOf("tiersEnabled" to mapOf(tierName to (onOff == "on")))
            }
            else -> {
                appendLocalChatMessage(usage)
                return
            }
        }

        migFunctions().getHttpsCallable("setLuxuryBotSequenceConfig")
            .call(callData)
            .addOnSuccessListener {
                appendLocalChatMessage("🎛️ $username updated Luxury Bot's sequence config.")
            }
            .addOnFailureListener { error ->
                appendLocalChatMessage("$username: Could not update config. ${error.localizedMessage ?: "Please try again."}")
            }
    }

    // /colorrequests — founder-only, lists pending Color Shop purchase
    // requests so migwith can decide what to /approvecolor or
    // /rejectcolor. Approval is intentionally migwith-only (see
    // approveColorPurchase server-side) — the founder account is the
    // sole gate on granting a paid perk, even though admin/staff can
    // still decline an obviously invalid request via /rejectcolor.
    fun listColorPurchaseRequests() {
        if (!isOwnerUser) {
            appendLocalChatMessage("$username: Only the founder account can use /colorrequests.")
            return
        }
        appDb.collection("color_purchase_requests")
            .whereEqualTo("status", "pending")
            .get()
            .addOnSuccessListener { snapshot ->
                if (snapshot.isEmpty) {
                    appendLocalChatMessage("$username: No pending color purchase requests.")
                    return@addOnSuccessListener
                }
                val lines = snapshot.documents.joinToString("\n") { doc ->
                    val requester = doc.getString("username") ?: "?"
                    val colorName = doc.getString("colorName") ?: "?"
                    val price = doc.getLong("price") ?: 0L
                    "• ${doc.id} — $requester wants $colorName (${"%,d".format(price)} coins)"
                }
                appendLocalChatMessage(
                    "$username: Pending color requests:\n$lines\n\n" +
                            "Use /approvecolor <id> or /rejectcolor <id>"
                )
            }
            .addOnFailureListener { error ->
                appendLocalChatMessage("$username: Could not load requests. ${error.localizedMessage ?: "Please try again."}")
            }
    }

    fun approveColorRequest(requestId: String) {
        if (!isOwnerUser) {
            appendLocalChatMessage("$username: Only the founder account can use /approvecolor.")
            return
        }
        migFunctions().getHttpsCallable("approveColorPurchase")
            .call(mapOf("requestId" to requestId))
            .addOnSuccessListener {
                appendLocalChatMessage("$username: Approved color request $requestId.")
            }
            .addOnFailureListener { error ->
                appendLocalChatMessage("$username: Could not approve. ${error.localizedMessage ?: "Please try again."}")
            }
    }

    fun rejectColorRequest(requestId: String) {
        migFunctions().getHttpsCallable("rejectColorPurchase")
            .call(mapOf("requestId" to requestId))
            .addOnSuccessListener {
                appendLocalChatMessage("$username: Rejected color request $requestId — coins refunded.")
            }
            .addOnFailureListener { error ->
                appendLocalChatMessage("$username: Could not reject. ${error.localizedMessage ?: "Please try again."}")
            }
    }

    // /pick [code] — Lucky Voucher: first person to type the currently
    // active code (dropped by dropLuckyVouchers every 20 minutes in a
    // fixed set of rooms) wins the coins. Server-side pickVoucher
    // decides who actually wins (one transaction, race-safe) — this
    // just calls it and shows the result to the picker only, via a
    // popup (voucherWinAmount / voucherPickError below); the room chat
    // itself never gets any message about who won or who tried.
    // (declared here, after appendLocalChatMessage — a local fun must come before its use)
    // 🎟 the voucher draw I joined (its code) and its result for me only
    var voucherJoinedCode by remember { mutableStateOf<String?>(null) }
    DisposableEffect(currentUid, roomName) {
        if (currentUid == null) return@DisposableEffect onDispose { }
        val since = System.currentTimeMillis()
        val reg = appDb.collection("voucher_results").document(currentUid).addSnapshotListener { snap, _ ->
            if (snap == null || !snap.exists()) return@addSnapshotListener
            val at = snap.getLong("atMs") ?: 0L
            val code = snap.getString("code").orEmpty()
            if (at < since || snap.getString("roomId") != roomName || code.isBlank() || code != voucherJoinedCode) return@addSnapshotListener
            voucherJoinedCode = null
            val amount = snap.getLong("amount") ?: 0L
            val people = snap.getLong("people") ?: 0L
            if (snap.getBoolean("won") == true) voucherWinAmount = amount
            else appendLocalChatMessage("$roomName: 🎟 Not this time — $people ${if (people == 1L) "person" else "people"} joined and someone else won. Good luck next time! 🍀")
        }
        onDispose { reg.remove() }
    }
    // 🎟 2026-11: /pick now JOINS a 15-second draw (one winner picked at random, so an
    // auto-pick script gains nothing). The join shows as a line only I see; the result
    // comes from voucher_results/{me} (the listener below): a win → the 🎉 popup,
    // otherwise a "Not this time" line.
    fun pickVoucherCode(code: String) {
        migFunctions().getHttpsCallable("pickVoucher")
            .call(mapOf("roomId" to roomName, "code" to code, "v" to 2))
            .addOnSuccessListener { result ->
                @Suppress("UNCHECKED_CAST")
                val data = result.getData() as? Map<String, Any?>
                val secs = (data?.get("endsInSec") as? Number)?.toLong() ?: 15L
                voucherJoinedCode = code
                appendLocalChatMessage(
                    if (data?.get("already") == true) "$roomName: 🎟 You're already in this draw — the winner is picked in $secs s."
                    else "$roomName: 🎟 You're in the draw! The winner is picked in $secs s."
                )
            }
            .addOnFailureListener { error ->
                voucherPickError = error.localizedMessage ?: "Could not join that voucher draw."
            }
    }

    // /invite <username> — a lightweight nudge, reusing the existing
    // generic "mention"-type alert (already covered by firestore.rules'
    // allowed alert types) rather than adding a brand new type that
    // would also need its own AlertsPage card to render well.
    fun inviteUserToRoom(targetUsername: String) {
        val target = targetUsername.trim().removePrefix("@")
        if (target.isBlank() || target.equals(username, ignoreCase = true)) return
        appDb.collection("alerts").add(
            mapOf(
                "toUsername" to target,
                "fromUsername" to username,
                "message" to "🏠 @$username invited you to join \"$roomName\"!",
                "type" to "mention",
                "read" to false,
                "createdAt" to FieldValue.serverTimestamp()
            )
        ).addOnSuccessListener {
            appendLocalChatMessage("$username: Invite sent to @$target.")
        }.addOnFailureListener { error ->
            appendLocalChatMessage("$username: Could not send invite. ${error.localizedMessage ?: "Please try again."}")
        }
    }


    fun writeFriendRequest(targetName: String) {
        run {
            // THE ACTUAL BUG: this used to write to
            // friend_requests/{uid}/incoming|outgoing/{uid} — a
            // subcollection shape the Requests page (FriendsPage) never
            // reads. It queries the flat friend_requests collection by
            // fromUsername/toUsername/status instead, the same shape
            // the "Find" tab's ADD button writes. A /friend request sent
            // from room chat never showed up there, and never sent an
            // alert either — writing it here in the same shape, plus
            // the same alert, is what makes it actually visible.
            appDb.collection("friend_requests").add(
                mapOf(
                    "fromUsername" to username,
                    "toUsername" to targetName,
                    "status" to "pending",
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).addOnSuccessListener {
                // PRIVACY FIX: this used to post "$username sent a friend
                // request to $targetName" into the shared room chat via
                // appendChatMessage, so EVERYONE in the room could see
                // who requested friendship with whom. A friend request
                // is private between the two people involved — the only
                // public-facing feedback should be a message to the
                // sender's own device confirming it went out (the
                // receiver already gets their own private notice via
                // the "alerts" write just below).
                // Shown as a popup (Toast) on the sender's own device
                // instead of a persistent chat bubble — a friend request
                // confirmation doesn't need to sit in the chat history.
                Toast.makeText(
                    roomMediaContext,
                    "🤝 Friend request sent to $targetName!",
                    Toast.LENGTH_SHORT
                ).show()
                appDb.collection("alerts").add(
                    mapOf(
                        "toUsername" to targetName,
                        "fromUsername" to username,
                        "message" to "$username sent you a friend request.",
                        "type" to "friend_request",
                        "read" to false,
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                )
                // XP for friend requests is no longer given for SENDING one
                // (anyone could spam requests for +10 XP each). The server
                // (onFriendRequestAccepted) gives +10 XP to BOTH people once
                // the request is ACCEPTED.
            }.addOnFailureListener { e ->
                appendLocalChatMessage("🤝 Friend request failed. ${e.localizedMessage ?: "Permission denied."}")
            }
        }
    }

    fun sendFriendRequest(targetUsername: String) {
        val senderUid = currentUid
        if (senderUid.isNullOrBlank() || targetUsername.isBlank() || targetUsername.equals(username, true)) return
        findUserByName(targetUsername).addOnSuccessListener { targetDoc ->
            if (targetDoc == null) {
                appendLocalChatMessage("🤝 User not found: ${targetUsername.trim()}")
                return@addOnSuccessListener
            }
            val targetName = targetDoc.getString("username")?.trim().orEmpty().ifBlank { targetUsername.trim() }
            // BUG FIX (the same person twice in Requests): /friend used to add a new
            // request every time, even when one was already pending or you were
            // already friends. Check both directions first.
            val col = appDb.collection("friend_requests")
            com.google.android.gms.tasks.Tasks.whenAllSuccess<com.google.firebase.firestore.QuerySnapshot>(
                col.whereEqualTo("fromUsername", username).whereEqualTo("toUsername", targetName).get(),
                col.whereEqualTo("fromUsername", targetName).whereEqualTo("toUsername", username).get()
            ).addOnSuccessListener { snaps ->
                val mine = snaps[0].documents.map { it.getString("status").orEmpty() }
                val theirs = snaps[1].documents.map { it.getString("status").orEmpty() }
                val note = when {
                    "accepted" in mine || "accepted" in theirs -> "🤝 You and $targetName are already friends."
                    "pending" in mine -> "🤝 You already sent $targetName a friend request."
                    "pending" in theirs -> "🤝 $targetName already sent you a request — accept it in Friends → Requests."
                    else -> null
                }
                if (note != null) {
                    Toast.makeText(roomMediaContext, note, Toast.LENGTH_SHORT).show()
                    return@addOnSuccessListener
                }
                writeFriendRequest(targetName)
            }.addOnFailureListener { writeFriendRequest(targetName) }
        }.addOnFailureListener { e ->
            appendLocalChatMessage("🤝 User lookup failed. ${e.localizedMessage ?: "Please try again."}")
        }
    }

    // /uf <name> — removes the friendship straight away (either friend may end
    // it). It used to write an "unfriend request" to unfriend_requests, which
    // the rules never allowed and nothing in the app ever read, so it always
    // failed with "Permission denied".
    fun sendUnfriendRequest(targetUsername: String) {
        val senderUid = currentUid
        if (senderUid.isNullOrBlank() || targetUsername.isBlank() || targetUsername.equals(username, true)) return
        findUserByName(targetUsername).addOnSuccessListener { targetDoc ->
            if (targetDoc == null) {
                appendLocalChatMessage("💔 User not found: ${targetUsername.trim()}")
                return@addOnSuccessListener
            }
            val targetName = targetDoc.getString("username")?.trim().orEmpty().ifBlank { targetUsername.trim() }
            val friendRequests = appDb.collection("friend_requests")
            val fromMe = friendRequests
                .whereEqualTo("fromUsername", username)
                .whereEqualTo("toUsername", targetName)
                .whereEqualTo("status", "accepted")
                .get()
            val toMe = friendRequests
                .whereEqualTo("fromUsername", targetName)
                .whereEqualTo("toUsername", username)
                .whereEqualTo("status", "accepted")
                .get()
            com.google.android.gms.tasks.Tasks.whenAllSuccess<com.google.firebase.firestore.QuerySnapshot>(fromMe, toMe)
                .addOnSuccessListener { snaps ->
                    val docs = snaps.flatMap { it.documents }
                    if (docs.isEmpty()) {
                        appendLocalChatMessage("💔 $targetName is not in your friends list.")
                        return@addOnSuccessListener
                    }
                    // the old way: delete the doc(s) here (until unfriendUser is deployed)
                    val removeDirectly = {
                        val batch = appDb.batch()
                        docs.forEach { batch.delete(it.reference) }
                        batch.commit().addOnSuccessListener {
                            // Only the sender sees this — it stays off the shared room chat.
                            appendLocalChatMessage("💔 $targetName removed from your friends.")
                        }.addOnFailureListener { e ->
                            appendLocalChatMessage("💔 Unfriend failed. ${e.localizedMessage ?: "Permission denied."}")
                        }
                    }
                    // 💔 the server ends it: it logs who did it and tells the other person
                    migFunctions().getHttpsCallable("unfriendUser")
                        .call(mapOf("username" to targetName, "via" to "app /uf"))
                        .addOnSuccessListener { appendLocalChatMessage("💔 $targetName removed from your friends.") }
                        .addOnFailureListener { e ->
                            val code = (e as? com.google.firebase.functions.FirebaseFunctionsException)?.code
                            if (code == com.google.firebase.functions.FirebaseFunctionsException.Code.NOT_FOUND ||
                                code == com.google.firebase.functions.FirebaseFunctionsException.Code.UNIMPLEMENTED
                            ) removeDirectly()
                            else appendLocalChatMessage("💔 Unfriend failed. ${e.localizedMessage ?: "Please try again."}")
                        }
                }
                .addOnFailureListener { e ->
                    appendLocalChatMessage("💔 Unfriend failed. ${e.localizedMessage ?: "Please try again."}")
                }
        }.addOnFailureListener { e ->
            appendLocalChatMessage("💔 User lookup failed. ${e.localizedMessage ?: "Please try again."}")
        }
    }

    // /park <hours> — pays PARK_COST_PER_HOUR (50) coins per hour to keep
    // this device's own presence listed in "Currently in this room" for
    // that many hours, even after leaving/going offline. All validation
    // and the coin charge happen server-side (parkRoomPresence); this
    // just calls it and reports the result as a popup, matching the
    // friend-request confirmation style rather than a chat bubble.
    fun parkRoom(hoursText: String) {
        val hours = hoursText.trim().toIntOrNull()
        if (hours == null || hours < 1 || hours > 24) {
            Toast.makeText(
                roomMediaContext,
                "Usage: /park <hours> — a whole number from 1 to 24.",
                Toast.LENGTH_LONG
            ).show()
            return
        }
        migFunctions()
            .getHttpsCallable("parkRoomPresence")
            .call(mapOf("roomId" to roomName, "hours" to hours))
            .addOnSuccessListener { result ->
                @Suppress("UNCHECKED_CAST")
                val data = result.data as? Map<String, Any?> ?: emptyMap()
                val cost = (data["cost"] as? Number)?.toLong() ?: (hours * 50L)
                Toast.makeText(
                    roomMediaContext,
                    "🅿️ Parked in $roomName for ${hours}h ($cost coins).",
                    Toast.LENGTH_LONG
                ).show()
            }
            .addOnFailureListener { e ->
                Toast.makeText(
                    roomMediaContext,
                    "Could not park: ${e.localizedMessage ?: "Please try again."}",
                    Toast.LENGTH_LONG
                ).show()
            }
    }

    fun runGiftShower(giftName: String, giftMessage: String, recipients: List<String>) {
        val icon = giftIconCache[giftName.lowercase(Locale.getDefault())] ?: "🎁"
        val myLevel = myLevelForPresence
        val messageSuffix = if (giftMessage.isNotBlank()) " — \"$giftMessage\"" else ""
        val unitPrice = giftPriceCache[giftName.lowercase(Locale.getDefault())] ?: 0L

        // Instant coin check: the balance is kept live, so if it is known we
        // can tell right away how many people the sender can afford, without
        // waiting for the server.
        var toSend = recipients
        if (unitPrice > 0L && myCoinBalance >= 0L) {
            val affordable = (myCoinBalance / unitPrice).toInt()
            if (affordable <= 0) {
                showerReport = "Not enough coins to send $giftName (¢${formatCoins(unitPrice)} each)."
                return
            }
            toSend = recipients.take(affordable)
        }
        val skippedForCoins = recipients.drop(toSend.size)

        // The room announcement is posted AFTER the server sends the gifts,
        // naming only the people who really got one. (It used to be posted
        // the moment Send was pressed, so a shower that failed — or only
        // partly went through — was still shown to the room as sent.)
        giftShowerScope.launch {
            // At least 2 s after the last Gift Shower (the web does the same).
            // Its room line is posted when the server answers, so the lines
            // come 2 s apart too.
            giftShowerGate.withLock {
                val wait = lastGiftShowerAt[0] + 2_000L - System.currentTimeMillis()
                if (wait > 0L) delay(wait)
                lastGiftShowerAt[0] = System.currentTimeMillis()
            }
            val outcome = runCatching {
                migFunctions()
                    .getHttpsCallable("sendGiftShower")
                    .call(
                        mapOf(
                            "roomId" to roomName,
                            "targets" to toSend,
                            "giftName" to giftName,
                            "message" to giftMessage,
                            // ⚡ the server writes the room line together with the payment
                            // (a hidden founder keeps posting it here, under their own name)
                            "postRoomLine" to !isHiddenFounder
                        )
                    )
                    .awaitTask()
            }

            val res = outcome.getOrNull()
            if (res == null) {
                val why = outcome.exceptionOrNull()?.localizedMessage ?: "Gift sending failed."
                showerReport = "The gift shower did not send.\n\nReason: $why"
                return@launch
            }

            @Suppress("UNCHECKED_CAST")
            val data = res.data as? Map<String, Any?> ?: emptyMap()
            val sent = (data["sentTo"] as? List<*>)?.mapNotNull { it?.toString() } ?: emptyList()
            val resolvedGift = data["giftName"]?.toString()?.ifBlank { giftName } ?: giftName
            val resolvedIcon = data["giftIcon"]?.toString()?.ifBlank { icon } ?: icon
            if (sent.isNotEmpty()) {
                // XP for a gift shower: +10 XP (the most one XP award may give,
                // see firestore.rules), shares the 30s "gift" cooldown.
                currentUid?.let { awardUserXp(db, it, 10L, "gift", 30_000L) }
                val shown = sent.take(5).joinToString(", ")
                val others = sent.size - 5
                val toText = if (others > 0) "$shown and $others other" else shown
                // ⚡ already written by the server (an older server: post it here, as before)
                if (data["roomLinePosted"] != true) appendChatMessage(
                    "<<💝*GIFT SHOWER* $username[$myLevel] gives a $resolvedGift $resolvedIcon to $toText! Hurray!>>$messageSuffix",
                    messageType = "gift",
                    messageColor = Color(0xFFFF2D95),
                    giftName = resolvedGift
                )
            }

            // Anyone who did not get the gift, with the reason. Shown in a
            // notice that stays until dismissed (a chat line would vanish on
            // the next chat refresh).
            val failedLines = mutableListOf<String>()
            (data["failed"] as? List<*>)?.forEach { item ->
                val entry = item as? Map<*, *> ?: return@forEach
                val who = entry["target"]?.toString().orEmpty()
                val why = entry["reason"]?.toString().orEmpty()
                    .removePrefix("🎁").trim().ifBlank { "Gift sending failed." }
                failedLines.add("• $who — $why")
            }
            skippedForCoins.forEach { failedLines.add("• $it — Not enough coins.") }
            if (failedLines.isNotEmpty()) {
                showerReport = "These people did not get the $resolvedGift:\n\n" +
                        failedLines.joinToString("\n")
            }
        }
    }

    // GIFT SHOWER — "/gift all <gift>" gives the gift to everyone else in the room.
    // No confirmation popup: pressing Send sends it straight away.
    fun startGiftShower(giftName: String, giftMessage: String) {
        // 🚪 (2026-11) taken out of the room (away too long, kicked, banned): no gift, same as a chat line
        if (autoLeftRoom) {
            appendLocalChatMessage("$roomName : You are not in $roomName chat room")
            showNotInRoomDialog = true
            return
        }
        val cleanGift = giftName.trim()
        if (currentUid.isNullOrBlank() || cleanGift.isBlank()) {
            appendLocalChatMessage("🎁 Usage: /gift all GiftName [-m message]")
            return
        }
        if (giftPriceCache.isNotEmpty() && !giftPriceCache.containsKey(cleanGift.lowercase(Locale.getDefault()))) {
            appendLocalChatMessage("🎁 No active gift named \"$cleanGift\".")
            return
        }
        val everyone = roomUsernames
            .filter { !it.equals(username, ignoreCase = true) }
            .distinct()
            .take(40)
        if (everyone.isEmpty()) {
            appendLocalChatMessage("🎁 There is nobody else in this room right now.")
            return
        }
        runGiftShower(cleanGift, giftMessage.trim().take(200), everyone)
    }

    fun sendNamedGift(target: String, giftName: String, giftMessage: String = "") {
        // 🚪 (2026-11) taken out of the room (away too long, kicked, banned): no gift, same as a chat line
        if (autoLeftRoom) {
            appendLocalChatMessage("$roomName : You are not in $roomName chat room")
            showNotInRoomDialog = true
            return
        }
        if (ReviewMode.active) { appendLocalChatMessage(ReviewMode.NOTE); ReviewMode.log("gift", roomName, "🎁 $giftName → $target ${giftMessage.take(200)}"); return }
        val senderUid = currentUid
        val cleanTarget = target.trim()
        val cleanGiftName = giftName.trim()
        val cleanGiftMessage = giftMessage.trim().take(200)

        if (senderUid.isNullOrBlank() || cleanTarget.isBlank() || cleanGiftName.isBlank()) {
            appendLocalChatMessage("🎁 Usage: /gift username Rose [-m message]")
            return
        }
        if (cleanTarget.equals("all", ignoreCase = true)) {
            startGiftShower(cleanGiftName, cleanGiftMessage)
            return
        }

        val messageSuffix = if (cleanGiftMessage.isNotBlank()) " — \"$cleanGiftMessage\"" else ""
        val cachedIcon = giftIconCache[cleanGiftName.lowercase(Locale.getDefault())] ?: "🎁"

        // BUG FIX (fake gifts in the room): the "X gives a Rose to Y" line used
        // to be posted to the room BEFORE the server had sent anything. When
        // the gift failed (not enough coins, wrong name, unknown gift) the
        // whole room still saw the gift — only the sender got a "did not
        // send" note — so anyone with 0 coins could "give" Diamond Rings.
        // The line is now posted only after the server confirms, with the
        // real gift and recipient names it returns.
        fun announceGift(giftShown: String, icon: String, recipient: String, serverLevel: Long? = null) {
            fun post(level: Long?) {
                val recipientTag = if (level != null && level > 0) " [$level]" else ""
                appendChatMessage(
                    "<<$username [$myLevelForPresence] gives a $giftShown $icon to $recipient$recipientTag!>>$messageSuffix",
                    messageType = "gift",
                    messageColor = Color(0xFFFF2D95),
                    giftName = giftShown
                )
            }
            // FIX ("level shows only when the person is in the room"): the
            // level now comes from the server's answer; the room-presence
            // cache is only a fallback, and when the person is NOT in the
            // room their profile is read once so the level still shows.
            if (serverLevel != null && serverLevel > 0) { post(serverLevel); return }
            val recipientUid = previousRoomUsers.entries.firstOrNull { (_, name) ->
                name.equals(recipient, ignoreCase = true)
            }?.key
            val cachedLevel = recipientUid?.let { previousRoomUserLevelBadge[it]?.first }
            if (cachedLevel != null) { post(cachedLevel.toLong()); return }
            profileFind("username", recipient)
                .addOnSuccessListener { snap ->
                    val doc = snap.documents.firstOrNull()
                    val lvl = doc?.getLong("level")
                        ?: doc?.let { levelFromXp(it.getLong("xp") ?: 0L).toLong() }
                    post(lvl)
                }
                .addOnFailureListener { post(null) }
        }

        // Secure server-side gift flow. The client never changes balance.
        migFunctions()
            .getHttpsCallable("sendGift")
            .call(
                mapOf(
                    "roomId" to roomName,
                    "target" to cleanTarget,
                    "giftName" to cleanGiftName,
                    "message" to cleanGiftMessage,
                    // ⚡ the server writes the room line together with the payment
                    "postRoomLine" to !isHiddenFounder
                )
            )
            .addOnSuccessListener { result ->
                @Suppress("UNCHECKED_CAST")
                val data = result.data as? Map<String, Any?> ?: emptyMap()
                val resolvedName = data["giftName"]?.toString()?.ifBlank { cleanGiftName } ?: cleanGiftName
                val resolvedRecipient = data["recipient"]?.toString()?.ifBlank { cleanTarget } ?: cleanTarget
                val resolvedIcon = data["giftIcon"]?.toString()?.ifBlank { cachedIcon } ?: cachedIcon
                // ⚡ already written by the server (an older server: post it here, as before)
                if (data["roomLinePosted"] != true)
                    announceGift(resolvedName, resolvedIcon, resolvedRecipient, (data["recipientLevel"] as? Number)?.toLong())

                // XP for sending a gift — same +5 XP (30s cooldown) the private
                // chat gift already gave. Room gifts used to give no XP at all.
                currentUid?.let { awardUserXp(db, it, 5L, "gift", 30_000L) }

                // The gift history (gift_activity) is written by the sendGift
                // Cloud Function itself; the rules refuse client writes to it.
            }
            .addOnFailureListener { error ->
                // 🚪 the server says I am not in the room any more: the room is covered, like a chat line
                if (error.localizedMessage.orEmpty().contains("You are not in this room")) {
                    appendLocalChatMessage("$roomName : You are not in $roomName chat room")
                    autoLeftRoom = true
                    showNotInRoomDialog = true
                    return@addOnFailureListener
                }
                // Only the sender sees this — nothing was announced to the room.
                appendLocalChatMessage(
                    "🎁 That gift did not actually send: ${error.localizedMessage ?: "Gift sending failed."}"
                )
            }
    }

    // ==================== SOCIAL / FUN COMMAND PRESENTATION ====================
    // Social commands are stored as normal room messages, but tagged with
    // a presentation type so they render in the middle of the chat in color.
    // /me is intentionally a normal chat bubble: the user's role color is
    // applied to the username and the action is rendered in rainbow colors.
    fun showSocialCommands() {
        appendChatMessage(
            "📜 miGlife Commands:\n" +
                    "/hug @user • /kiss @user • /love @user • /heart @user • /cuddle @user • /pat @user • /poke @user • /tickle @user\n" +
                    "/highfive @user • /wink @user • /blush @user • /slap @user • /hold @user • /boo @user • /laugh @user • /cry @user • /dance @user • /sing @user\n" +
                    "/wave @user • /smile @user • /angry @user • /scare @user • /surprise @user • /clap @user • /cheer @user\n" +
                    "/bro @user • /sis @user • /friend @user • /bestie @user • /respect @user • /sorry @user • /thanks @user • /welcome @user\n" +
                    "/birthday @user • /goodmorning @user • /goodafternoon @user • /goodevening @user • /goodnight @user\n" +
                    "Short: /gm • /ga • /ge • /gn • /ty • /hbd • /gl (+ @user)\n" +
                    "/rose @user • /flower @user • /cake @user • /coffee @user • /chocolate @user • /diamond @user • /ring @user • /crown @user • /teddy @user • /present @user\n" +
                    "/hi • /hello • /bye • /sleep • /wb\n" +
                    "Status: /brb • /away • /afk (🟠 Away) • /busy (🔴 Busy) • /back • /online (🟢 Online)\n" +
                    "Info: /whois @user (profile popup)\n" +
                    "Friends: /f user (friend request) • /uf user (unfriend)\n" +
                    "/me text • /jump • /run • /welcomeall\n" +
                    "Feelings: /feel [name] sad|happy|loved|angry|… [-m message]\n" +
                    "/8ball question • /fortune • /roll [max]\n" +
                    "Game bots: /bot lowcard • /bot cricket • /bot trivia • /bot stop\n" +
                    "/beibei @user • /challenge @user • /champion @user • /cheers @user • /frenzy @user • /go @user • /gold @user\n" +
                    "/huanhuan @user • /jingjing @user • /lose @user • /luck @user • /medal @user • /nini @user • /proud @user\n" +
                    "/record @user • /taunt @user • /torch @user • /win @user • /winner @user • /yingying @user\n" +
                    "/goal @user • /penalty @user • /freekick @user • /offside @user • /handball @user • /red @user • /yellow @user\n" +
                    "/commands • /help",
            messageType = "social"
        )
    }

    fun socialTarget(parts: List<String>): String {
        return parts.getOrNull(1)
            ?.trim()
            ?.removePrefix("@")
            ?.takeIf { it.isNotBlank() }
            ?: "everyone"
    }

    // Short forms people actually type: /gn = /goodnight, /gm = /goodmorning, …
    val socialAliases = mapOf(
        "/gn" to "/goodnight", "/gm" to "/goodmorning",
        "/ga" to "/goodafternoon", "/ge" to "/goodevening",
        "/ty" to "/thanks", "/hbd" to "/birthday", "/gl" to "/luck"
    )

    fun socialAction(rawCommand: String, target: String) {
        val command = socialAliases[rawCommand] ?: rawCommand
        val typed = target.removePrefix("@").trim()
        // A line to a name must be to someone in the room (miglife: "/agree sabuuj"
        // went out with a typo). The name is written as it is in the room.
        val inRoom = if (typed.isBlank() || typed.equals("everyone", ignoreCase = true) || roomUsernames.isEmpty()) typed
            else roomUsernames.firstOrNull { it.equals(typed, ignoreCase = true) }.orEmpty()
        if (typed.isNotBlank() && inRoom.isEmpty()) {
            appendLocalChatMessage("$typed is not in the room.")
            return
        }
        val t = inRoom.ifBlank { "everyone" }
        val message = when (command) {
            "/hug" -> "$username gives $t a warm tight hug! 🤗"
            "/kiss" -> "$username plants a kiss on $t! 💋"
            "/love" -> "$username sends love to $t! ❤️"
            "/heart" -> "$username sends a heart to $t! 💖"
            "/cuddle" -> "$username cuddles up with $t! 🫂"
            "/pat" -> "$username gives $t a gentle pat! 🥰"
            "/poke" -> "$username pokes $t 👉"
            "/tickle" -> "$username tickles $t! 😂"
            "/highfive", "/hfive" -> "$username gives $t a high-five! 🙌"
            "/wink" -> "$username winks at $t! 😉"
            "/blush" -> "$username blushes at $t! 😳"
            "/slap" -> "$username playfully slaps $t! 👋"
            "/hold" -> "$username holds $t's hand! 🤝"
            "/boo" -> "$username jumps out and boos $t! 👻"
            "/laugh" -> "$username bursts out laughing with $t! 😂"
            "/cry" -> "$username cries on $t's shoulder! 😭"
            "/dance" -> "$username breaks into a dance with $t! 💃"
            "/sing" -> "$username sings a song for $t! 🎤"
            "/wave" -> "$username waves at $t! 👋"
            "/smile" -> "$username flashes a smile at $t! 😊"
            "/angry" -> "$username is fuming at $t! 😡"
            "/scare" -> "$username jumps out to scare $t! 😱"
            "/surprise" -> "$username surprises $t! 🎉"
            "/clap" -> "$username claps for $t! 👏"
            "/cheer" -> "$username cheers loudly for $t! 🎉"
            "/bro" -> "$username calls $t their bro! 🤝"
            "/sis" -> "$username calls $t their sis! 💗"
            "/friend" -> "$username wants to be friends with $t! 🤝"
            "/bestie" -> "$username declares $t their bestie! 💞"
            "/respect" -> "$username shows $t some respect! 🫡"
            "/sorry" -> "$username says a sincere sorry to $t! 🙏"
            "/thanks", "/thank" -> "$username thanks $t! 🙏"
            "/welcome" -> "$username gives $t a warm welcome! 🌟"
            "/birthday" -> "$username wishes $t a very Happy Birthday! 🎂🎉"
            "/goodmorning" -> "$username wishes $t a good morning! 🌅"
            "/goodnight" -> "$username signs off — good night & sweet dreams, $t! 🌙"
            "/goodafternoon" -> "$username wishes $t a good afternoon! ☀️"
            "/goodevening" -> "$username wishes $t a good evening! 🌇"
            "/rose" -> "$username hands $t a rose! 🌹"
            "/flower" -> "$username sends flowers to $t! 🌸"
            "/cake" -> "$username sends a cake to $t! 🎂"
            "/coffee" -> "$username offers $t a coffee! ☕"
            "/chocolate" -> "$username sends chocolate to $t! 🍫"
            "/diamond" -> "$username sends a diamond to $t! 💎"
            "/ring" -> "$username sends a ring to $t! 💍"
            "/crown" -> "$username places a crown on $t! 👑"
            "/teddy" -> "$username sends a teddy bear to $t! 🧸"
            "/present" -> "$username sends a present to $t! 🎁"
            "/hi" -> "$username waves and says Hi! 👋"
            "/hello" -> "$username says Hello! 👋"
            "/bye" -> "$username says Bye! 👋"
            "/brb" -> "$username will be right back! 🔙"
            "/afk" -> "$username has gone AFK! 💤"
            "/away" -> "$username is away! 🟠"
            "/back" -> "$username is back! 👋"
            "/sleep" -> "$username is heading off to sleep! 😴"
            "/busy" -> "$username is busy right now! ⏳"
            "/online" -> "$username just came online! 🟢"
            "/wb" -> "Welcome back, $username! 👋"
            "/jump" -> "$username jumps for joy! 🦘"
            "/run" -> "$username takes off running! 🏃"
            "/welcomeall" -> "$username welcomes everyone! 🌟"
            "/beibei" -> "$username summons Beibei's luck for $t! 🐟"
            "/challenge" -> "$username throws down a challenge to $t! ⚔️"
            "/champion" -> "$username crowns $t the champion! 🏆"
            "/cheers" -> "$username raises a toast with $t! 🥂"
            "/frenzy" -> "$username whips up a frenzy with $t! 🔥"
            "/go" -> "$username shouts \"Go $t!\" 🏃"
            "/gold" -> "$username hands $t the gold! 🥇"
            "/huanhuan" -> "$username lights it up with Huanhuan for $t! 🔥"
            "/jingjing" -> "$username shares a Jingjing hug with $t! 🐼"
            "/lose" -> "$username admits defeat to $t. 😞"
            "/luck" -> "$username wishes $t good luck! 🍀"
            "/medal" -> "$username awards a medal to $t! 🎖️"
            "/nini" -> "$username sends a Nini kite to $t! 🪁"
            "/proud" -> "$username is so proud of $t! 🥹"
            "/record" -> "$username sets a new record with $t! 📈"
            "/taunt" -> "$username taunts $t! 😏"
            "/torch" -> "$username passes the torch to $t! 🔥"
            "/win" -> "$username wins against $t! 🏅"
            "/winner" -> "$username declares $t the winner! 🏆"
            "/yingying" -> "$username races Yingying with $t! 🦌"
            "/goal" -> "$username scores a GOAL! ⚽🎯 YESSS!"
            "/penalty" -> "$username wins a penalty against $t! 🎯"
            "/freekick" -> "$username lines up a free kick against $t! 🥅"
            "/offside" -> "$username calls $t OFFSIDE! 🚩"
            "/handball" -> "$username calls handball on $t! ✋"
            "/red" -> "$username shows $t a RED CARD! 🟥"
            "/yellow" -> "$username shows $t a YELLOW CARD! 🟨"
            else -> extraSocialMessage(command, username, t)
        }
        if (message != null) appendChatMessage("**$message**", messageType = "social")
    }

    // 💭 /feel [name] feeling [-m message]: 5 coins, like a gift line — the server
    // ("feel") takes the coins and writes "<<vip [50] feels 😢 Sad with miglife [44]!>> — "Sorry for that""
    fun feelCommand(parts: List<String>) {
        val mIndex = parts.indexOfFirst { it.equals("-m", ignoreCase = true) }
        val words = (if (mIndex > 0) parts.subList(1, mIndex) else parts.drop(1)).filter { it.isNotBlank() }
        val note = if (mIndex > 0) parts.drop(mIndex + 1).joinToString(" ").trim().take(200) else ""
        giftShowerScope.launch {
            val catalog = FeelCatalog.load()
            // the feeling can come first or after the name; "missing you" is two words
            var feeling: FeelK? = null
            val rest = mutableListOf<String>()
            var i = 0
            while (i < words.size) {
                val w = words[i]
                if (feeling == null && (w.equals("missing", true) || w.equals("miss", true)) && words.getOrNull(i + 1).equals("you", true)) {
                    feeling = FeelCatalog.match("missingyou", catalog)
                    i += 2
                    continue
                }
                val m = if (feeling == null) FeelCatalog.match(w, catalog) else null
                if (m != null) feeling = m else rest += w
                i++
            }
            val f = feeling
            if (f == null) {
                appendLocalChatMessage(
                    "💭 Usage: /feel [name] feeling [-m message] — 5 coins — e.g. /feel miglife sad -m Sorry for that\n" +
                        "Feelings: " + catalog.joinToString(" · ") { "${it.emoji} ${it.label.lowercase().replace(" ", "")}" }
                )
                return@launch
            }
            val now = System.currentTimeMillis()
            if (now - lastFeelAtMs < 10_000L) {
                appendLocalChatMessage("💭 Please wait a few seconds before the next /feel.")
                return@launch
            }
            val typed = rest.firstOrNull()?.removePrefix("@")?.trim().orEmpty()
            // 👤 any miGlife ID, in the room or not (like a gift) — the server checks the name
            val target = if (typed.isBlank()) "" else roomUsernames.firstOrNull { it.equals(typed, ignoreCase = true) } ?: typed
            lastFeelAtMs = now
            runCatching { FeelCatalog.send(roomName, f.id, target, note) }
                .onFailure { e ->
                    lastFeelAtMs = 0L
                    val why = (e as? com.google.firebase.functions.FirebaseFunctionsException)?.message?.takeIf { it.isNotBlank() }
                    appendLocalChatMessage(why ?: "💭 Could not send. Please try again.")
                }
        }
    }

    fun handleMeCommand(clean: String) {
        val action = clean.removePrefix("/me").trim()
        if (action.isBlank()) {
            appendChatMessage(username, messageType = "me")
            return
        }
        appendChatMessage("$username: $action", messageType = "me")
    }

    // /8ball <question> — classic Magic 8-Ball, one random reply per call.
    val eightBallReplies = listOf(
        "It is certain.", "Without a doubt.", "Yes, definitely.",
        "You may rely on it.", "As I see it, yes.", "Most likely.",
        "Outlook good.", "Yes.", "Signs point to yes.",
        "Reply hazy, try again.", "Ask again later.",
        "Better not tell you now.", "Cannot predict now.",
        "Concentrate and ask again.", "Don't count on it.",
        "My reply is no.", "My sources say no.",
        "Outlook not so good.", "Very doubtful."
    )
    fun handleEightBall(clean: String) {
        val question = clean.removePrefix("/8ball").trim()
        if (question.isBlank()) {
            appendLocalChatMessage("$username: Usage: /8ball your question")
            return
        }
        val reply = eightBallReplies.random()
        appendChatMessage("**$username says: $reply**", messageType = "social")
    }

    // 🎤 /sing — a random short song line (miGlife's own words, not real
    // lyrics), the same list as the web; with a name it is sung for them.
    val singSongs = listOf(
        "pop" to "Turn the night up, let the city glow, we're dancing slow wherever the lights go",
        "pop" to "Got a heart like a radio, playing your name on every station I know",
        "rock" to "Thunder in my chest, I'm running with the storm, I was never meant to stay inside the norm",
        "rock" to "Break the walls down, shout it to the sky, we were born to live loud and we were born to fly",
        "love" to "Every message from you lights my screen like a sunrise in between",
        "love" to "You're the song stuck in my head, every word you ever said",
        "love" to "Hold my hand through the rain and the rush, the world goes quiet when you're near enough",
        "happy" to "Wake up, shake up, the day is brand new, there's a smile out here waiting for you",
        "happy" to "Clap your hands, stamp your feet, life is sweeter with a beat",
        "sad" to "Empty chair beside the window, cold tea on the table, I'd call you if I was able",
        "sad" to "Stars keep shining though the night feels long, I'll keep humming till I find my song",
        "rap" to "Mic in my hand and the room on mute, every word I spit is a golden route",
        "rap" to "Started from the lobby now we're running the room, coins in the pocket and the vibes in bloom",
        "folk" to "Down by the river where the old boats sleep, I left a promise that I mean to keep",
        "folk" to "Green fields calling, mango trees sway, the road back home is a song all the way",
        "party" to "Hands up high if you're feeling alright, we're gonna chat till the morning light",
        "party" to "DJ, play it louder, let the whole room shake, this is the party that the stars can't fake",
        "dream" to "Paper planes and big ideas, flying past my doubts and fears",
        "dream" to "One more step and one more try, I'm painting my name across the sky",
        "friendship" to "Friends like you are hard to find, you're the good news on my mind"
    )
    // …and Bangla: miGlife's own lines plus real lines (কলি) from songs that
    // are free to use now (public domain: Rabindranath, Lalon, Hason Raja,
    // Dwijendralal, Atulprasad, Rajanikanta). Half the time each.
    val singBanglaSongs = listOf(
        "a Bangla song" to "নদীর ধারে বসে আছি, তোমার কথা ভাবি, মেঘের ভেলায় চিঠি পাঠাই, তুমি কি তা পাবি",
        "a Bangla song" to "জোছনা রাতে ছাদে বসে গুনি তারার সারি, তোমার হাসি মনে পড়ে, ফিরি কি আর বাড়ি",
        "a Bangla song" to "বৃষ্টি নামে টিনের চালে, টাপুর টুপুর সুর, তুমি আছো কাছেই যেন, তবু অনেক দূর",
        "a Bangla song" to "সকাল বেলার রোদ্দুরে আজ মনটা হলো রঙিন, তোমায় নিয়ে গান বাঁধি আমি সারাটা দিন",
        "a Bangla song" to "চায়ের কাপে ঝড় উঠেছে, আড্ডা জমে ভারী, বন্ধু তোরা পাশে থাকলে দুঃখ কি আর পারি",
        "a Bangla song" to "মাটির পথে হেঁটে চলি, ধানের ক্ষেতে হাওয়া, এই দেশেরই গান গাই, এটাই আমার চাওয়া",
        "a Bangla song" to "কাশফুলের দোলায় দোলে শরৎ এলো ফিরে, নীল আকাশে সাদা মেঘ ভাসে ধীরে ধীরে",
        "a Bangla song" to "ফোনের পর্দায় তোমার নাম, হাসি থামে না আর, এক লাইনের মেসেজেই ভরে যায় সংসার",
        "a Bangla song" to "রাত জেগে চ্যাট করি, ঘুম আসে না চোখে, তোমার একটা ইমোজি দেখে আনন্দ লাগে বুকে",
        "a Bangla song" to "মেঘলা দিনে মন খারাপ, জানালা খোলা রাখি, হাওয়ায় ভেসে আসে যদি তোমার ডাকাডাকি",
        "a Bangla song" to "নৌকা বাইছে মাঝি ভাই, ভাটিয়ালির টানে, নদী জানে কত কথা লুকিয়ে আছে প্রাণে",
        "a Bangla song" to "শিমুল পলাশ ফুটেছে আজ, বসন্তের ডাক, মনের ভেতর কোকিল গায়, দুঃখগুলো থাক",
        "a Bangla song" to "তুমি আমার রুমের আলো, চ্যাটের সেরা লাইন, তোমায় ছাড়া জমে না আর এই আড্ডার টাইম",
        "a Bangla song" to "হারিয়ে গেছি শহরের ভিড়ে, খুঁজি একটু ছায়া, গ্রামের বাড়ির উঠোন জুড়ে মায়ের হাতের মায়া",
        "a Bangla song" to "ভোরের পাখি ডেকে বলে ওঠো এবার ভাই, নতুন দিনে নতুন আশা, থেমে থাকার নাই",
        "a Bangla song" to "একলা পথে চলতে গিয়ে পেয়েছি তোদের সাথ, বন্ধু মানে হাসি কান্না, হাতে রাখা হাত",
        "a Bangla song" to "সাগর পাড়ে ঢেউয়ের সাথে খেলি লুকোচুরি, বালির ওপর নাম লিখি, ঢেউ নেয় তা চুরি",
        "a Bangla song" to "হৃদয় জুড়ে তোমার ছবি, চোখের পাতায় স্বপ্ন, তুমি পাশে থাকলে জীবন হয় যে সুসম্পন্ন",
        "a Bangla song" to "গরম ভাতে ডাল আর আলু ভর্তা, মায়ের রান্না সেরা, পৃথিবীর সব খাবার হারে, এটাই আমার ঘেরা",
        "a Bangla song" to "জ্যামে বসে গান শুনি, হর্ন বাজে চারপাশ, তবু মনে সুর বাজে, তুমিই আমার আকাশ",
        "a Bangla song" to "আজ মনটা ভালো নেই, তবু হাসি মুখে, তোমার একটা কথা পেলে ব্যথা যায় যে চুকে",
        "a Bangla song" to "চাঁদের আলোয় নদীর জলে রুপালি ঝিকিমিকি, তোমার কথা ভেবে আমি গানের খাতায় লিখি",
        "a Bangla song" to "খেলার মাঠে গোল দিয়েছি, চিৎকারে ফাটে আকাশ, জিতে গেছি আজকে মোরা, পূর্ণ হলো আশ",
        "a Bangla song" to "ঈদের চাঁদ উঠেছে আজ, খুশির হাওয়া বয়, সবার মুখে হাসি দেখে মনটা ভরে রয়",
        "a Bangla song" to "পূজার ঢাকের বাদ্যি বাজে, আলোয় ভরা পাড়া, উৎসবের এই দিনগুলোতে সবাই আত্মহারা",
        "a Bangla song" to "বর্ষা এলো কদম ফুলে, ভিজে গেল মাঠ, কাগজের নৌকা ভাসাই, পার হই যে ঘাট",
        "a Bangla song" to "দূর প্রবাসে বসে থাকি, মনটা পড়ে দেশে, মায়ের ডাক শুনি যেন বাতাসেরই বেশে",
        "a Bangla song" to "গিটার হাতে বসে আছি, সুরটা খুঁজে পাই, তোমার নামে নতুন গান আজকে আমি গাই",
        "a Bangla song" to "ছোট্ট একটা স্বপ্ন আছে, বড় হবে একদিন, পরিশ্রমে জিতব আমি, শোধ হবে সব ঋণ",
        "a Bangla song" to "শীতের সকাল কুয়াশা ঢাকা, খেজুর রসের হাঁড়ি, ভাপা পিঠার গন্ধে ভরে আমার গ্রামের বাড়ি",
        "a Bangla song" to "তোমার চোখে আকাশ দেখি, তোমার কথায় গান, তুমি ছাড়া এই জীবনটা লাগে যে বেমান",
        "a Bangla song" to "রুমে এসে সবাইকে জানাই হাসিমুখে সালাম, এই আড্ডার বন্ধুরা সব আমার প্রাণের দাম",
        "a Bangla song" to "হাল ছেড়ো না বন্ধু আমার, ঝড় তো আসবেই, অন্ধকারের শেষে আবার সূর্য হাসবেই",
        "a Bangla song" to "সন্ধ্যা নামে গ্রামের পথে, জোনাকিরা জ্বলে, ঝিঁঝিঁ পোকার গানের সাথে মনের কথা বলে",
        "a Bangla song" to "বইয়ের পাতায় শুকনো ফুল, পুরোনো এক স্মৃতি, তোমায় নিয়ে লেখা আছে হাজার কবিতা গীতি",
        "a Bangla song" to "নাচো সবাই তালে তালে, আজকে পার্টি রাতে, আনন্দেরই ঢেউ উঠুক সবার সাথে সাথে",
        "a Bangla song" to "লাল সবুজের পতাকা উড়ে, বুকে ভরা গর্ব, এই দেশটা আমার মায়ের মতো, সবার সেরা পর্ব",
        "a Bangla song" to "চুপি চুপি বলছি তোমায়, শোনো মনের কথা, তুমি এলে মুছে যায় সব দুঃখ আর ব্যথা",
        "a Bangla song" to "ট্রেনের জানালায় মাথা রেখে দেখি সবুজ মাঠ, ছুটে চলে জীবন গাড়ি, পেরিয়ে হাজার ঘাট",
        "a Bangla song" to "শেষ বিকেলের আলোয় রাঙা পদ্মার ঢেউ, এমন সুন্দর দেশটাকে ভালো না বাসে কেউ",
        "a Rabindra Sangeet" to "যদি তোর ডাক শুনে কেউ না আসে তবে একলা চলো রে",
        "a Rabindra Sangeet" to "আমারো পরানো যাহা চায়, তুমি তাই, তুমি তাই গো",
        "a Rabindra Sangeet" to "পুরানো সেই দিনের কথা ভুলবি কি রে হায়",
        "a Rabindra Sangeet" to "আকাশ ভরা সূর্য তারা, বিশ্বভরা প্রাণ",
        "a Rabindra Sangeet" to "আমি চিনি গো চিনি তোমারে, ওগো বিদেশিনী",
        "a Rabindra Sangeet" to "ভালোবাসি ভালোবাসি, এই সুরে কাছে দূরে জলে স্থলে বাজায় বাঁশি",
        "a Rabindra Sangeet" to "আজি ঝর ঝর মুখর বাদর দিনে",
        "a Rabindra Sangeet" to "মেঘের কোলে রোদ হেসেছে, বাদল গেছে টুটি",
        "a Rabindra Sangeet" to "আমরা সবাই রাজা আমাদের এই রাজার রাজত্বে",
        "a Rabindra Sangeet" to "ওরে গৃহবাসী খোল্‌ দ্বার খোল্‌, লাগল যে দোল",
        "a Rabindra Sangeet" to "আমার মুক্তি আলোয় আলোয় এই আকাশে",
        "a Rabindra Sangeet" to "তুমি রবে নীরবে হৃদয়ে মম",
        "a Rabindra Sangeet" to "এসো হে বৈশাখ, এসো এসো",
        "a Rabindra Sangeet" to "আলো আমার আলো ওগো আলোয় ভুবন ভরা",
        "a Rabindra Sangeet" to "মম চিত্তে নিতি নৃত্যে কে যে নাচে, তাতা থৈথৈ",
        "a Rabindra Sangeet" to "আমার হিয়ার মাঝে লুকিয়ে ছিলে দেখতে আমি পাইনি",
        "a Rabindra Sangeet" to "আমি তোমার সঙ্গে বেঁধেছি আমার প্রাণ সুরের বাঁধনে",
        "a Rabindra Sangeet" to "সখী, ভাবনা কাহারে বলে",
        "a Rabindra Sangeet" to "আমার এই পথ চাওয়াতেই আনন্দ",
        "a Rabindra Sangeet" to "গ্রাম ছাড়া ওই রাঙা মাটির পথ, আমার মন ভুলায় রে",
        "a Rabindra Sangeet" to "যেতে যেতে একলা পথে নিবেছে মোর বাতি",
        "a Rabindra Sangeet" to "মোর ভাবনারে কী হাওয়ায় মাতালো",
        "a Rabindra Sangeet" to "আজ জ্যোৎস্নারাতে সবাই গেছে বনে",
        "a Rabindra Sangeet" to "ও আমার দেশের মাটি, তোমার 'পরে ঠেকাই মাথা",
        "a Rabindra Sangeet" to "ফাগুন হাওয়ায় হাওয়ায় করেছি যে দান",
        "a Rabindra Sangeet" to "এই কথাটি মনে রেখো, তোমাদের এই হাসিখেলায়",
        "a Lalon geeti" to "খাঁচার ভিতর অচিন পাখি কেমনে আসে যায়",
        "a Lalon geeti" to "সব লোকে কয় লালন কী জাত সংসারে",
        "a Lalon geeti" to "মিলন হবে কত দিনে, আমার মনের মানুষের সনে",
        "a Lalon geeti" to "বাড়ির কাছে আরশিনগর, সেথা এক পড়শি বসত করে",
        "a Lalon geeti" to "জাত গেল জাত গেল বলে, একি আজব কারখানা",
        "a Lalon geeti" to "আমি অপার হয়ে বসে আছি, ওহে দয়াময়",
        "a Lalon geeti" to "সময় গেলে সাধন হবে না",
        "a Hason Raja song" to "লোকে বলে বলে রে, ঘর বাড়ি ভালা নায় আমার",
        "a Hason Raja song" to "নিশা লাগিলো রে, বাঁকা দুই নয়নে নিশা লাগিলো রে",
        "a Hason Raja song" to "মাটির পিঞ্জিরার মাঝে বন্দী হইয়া রে, কান্দে হাছন রাজার মন মনিয়া রে",
        "a Dwijendralal song" to "ধনধান্য পুষ্প ভরা আমাদের এই বসুন্ধরা",
        "an Atulprasad song" to "মোদের গরব, মোদের আশা, আ মরি বাংলা ভাষা",
        "a Rajanikanta song" to "মায়ের দেওয়া মোটা কাপড় মাথায় তুলে নে রে ভাই"
    )
    fun handleSing(target: String) {
        val t = target.removePrefix("@")
        // 🎤 miGlife's new songs (miGlife secret → Sing Songs) are added to the
        // Bangla songs; every song has the same chance
        SingLines.refresh()
        val bangla = singBanglaSongs + SingLines.lines
        val (kind, line) = if (kotlin.random.Random.nextBoolean()) bangla.random()
            else singSongs.random().let { (genre, l) -> "a $genre song" to l }
        val forWho = if (t.isNotBlank() && t != "everyone") " for $t" else ""
        appendChatMessage("**$username is singing $kind$forWho, \"$line\" 🎤**", messageType = "social")
    }

    // /fortune — a random fortune-cookie-style message, no arguments needed.
    val fortuneMessages = listOf(
        "A beautiful, smart, and loving person will be coming into your life.",
        "A dubious friend may be an enemy in camouflage.",
        "A fresh start will put you on your way.",
        "A golden egg of opportunity falls into your lap this month.",
        "Now is the time to try something new.",
        "Patience is your greatest asset today.",
        "The best things in life are yet to come.",
        "You will discover a talent you didn't know you had.",
        "A pleasant surprise is waiting for you.",
        "Good things come to those who wait, but better things come to those who work.",
        "Your hard work is about to pay off.",
        "An unexpected friendship will brighten your day.",
        "Fortune favors the bold — take that first step.",
        "A small act of kindness will come back to you tenfold.",
        "This is a good time to trust your instincts."
    )
    fun handleFortune() {
        appendChatMessage("**$username's fortune: ${fortuneMessages.random()}**", messageType = "social")
    }

    // /roll [max] — rolls a random number from 1 to [max] (default 100).
    fun handleDiceRoll(clean: String) {
        val arg = clean.removePrefix("/roll").trim()
        val max = arg.toIntOrNull()?.coerceIn(2, 1_000_000) ?: 100
        val result = kotlin.random.Random.nextInt(1, max + 1)
        appendChatMessage("**$username rolls $result**", messageType = "social")
    }

    // Admin/Staff stop of a running Luxury Bot / LowCard round. Used by BOTH
    // the !stop command and the ■ button. The stop runs on the server: it
    // REFUNDS every bet / entry first and only then closes the round. Writing
    // straight to the game document from the phone (what the ■ button still
    // did) ended a Luxury round with every bet in it lost.
    fun adminStopRunningBot() {
        if (!isLowCardOfficial && !isPhantomOfficialRoom) return
        val stopBotName = if (isLowCardOfficial) "LowCard Bot" else botName
        migFunctions().getHttpsCallable("adminStopBot")
            .call(mapOf("roomId" to roomName))
            .addOnSuccessListener { stopResult ->
                val stopData = stopResult.data as? Map<*, *>
                val reason = stopData?.get("reason")?.toString().orEmpty()
                when {
                    reason == "settling" ->
                        appendLocalChatMessage("$stopBotName: The round is paying out right now. Try !stop again in a few seconds.")
                    reason.startsWith("not-running") ->
                        appendLocalChatMessage("$stopBotName: The bot is not running.")
                    else -> {
                        botRunning = false
                        phase = "IDLE"
                        liveBetMessage = null
                        updatePresenceActivity("In Room")
                        // A refund already posts its own notice on the server.
                        if (stopData?.get("refunded") != true) {
                            appendChatMessage("$stopBotName: Bot stopped.")
                        }
                    }
                }
            }
            .addOnFailureListener { stopError ->
                appendLocalChatMessage("$stopBotName: Could not stop the bot. ${stopError.localizedMessage ?: "Please try again."}")
            }
    }

    fun handleCommand(text: String) {
        val clean = text.trim()
        if (clean.isBlank()) return
        if (autoLeftRoom) {
            // ⏰ Not in the room any more (away too long, kicked or banned):
            // nothing is sent, the room just says so.
            appendLocalChatMessage("$roomName : You are not in $roomName chat room")
            showNotInRoomDialog = true
            return
        }

        val parts = clean.split(Regex("\\s+"))
        val command = parts.firstOrNull()?.lowercase(Locale.getDefault()) ?: ""

        // Social/fun commands are handled before mute/silence so they work as room actions.
        when (command) {
            "/commands", "/command", "/help" -> {
                showCommandList = true   // 📜 the Command page (tap a command to use it)
                return
            }
            "/feel", "/feeling" -> {
                feelCommand(parts)
                return
            }
            in EXTRA_SOCIAL_COMMANDS -> {
                socialAction(command, socialTarget(parts))
                return
            }
            "/whois" -> {
                val target = parts.getOrNull(1)?.removePrefix("@")?.trim().orEmpty()
                if (target.isBlank()) {
                    appendLocalChatMessage("ℹ Use /whois [username] — e.g. /whois life")
                    return
                }
                migFunctions().getHttpsCallable("whoisUser").call(mapOf("username" to target))
                    .addOnSuccessListener { r -> whoisInfo = r.data as? Map<*, *> }
                    .addOnFailureListener { e ->
                        appendLocalChatMessage("❌ /whois: " + (e.message ?: "User not found."))
                    }
                return
            }
            // 🏷 /checktag username (was /tag) — who has this user tagged (only you see the answer)
            "/checktag" -> {
                val target = parts.getOrNull(1)?.removePrefix("@")?.trim().orEmpty()
                if (target.isBlank()) {
                    appendLocalChatMessage("ℹ Use /checktag [username] — e.g. /checktag sailor")
                    return
                }
                migFunctions().getHttpsCallable("checkUserTag").call(mapOf("username" to target))
                    .addOnSuccessListener { r ->
                        val data = r.data as? Map<*, *>
                        val who = data?.get("username")?.toString()?.ifBlank { target } ?: target
                        val tags = (data?.get("tags") as? List<*>).orEmpty().mapNotNull { it as? Map<*, *> }
                        // Short answer only: who tagged them — Merchant or Mentor.
                        val kinds = tags.mapNotNull {
                            when (it["kind"]?.toString()) {
                                "merchant" -> "Merchant"
                                "mentor" -> "Mentor"
                                else -> null   // the merchant's mentor (0.5%) is not a direct tag
                            }
                        }.distinct()
                        tagCheckResult = who to kinds.isNotEmpty()
                    }
                    .addOnFailureListener { e ->
                        appendLocalChatMessage("❌ /checktag: " + (e.message ?: "User not found."))
                    }
                return
            }
            "/me" -> {
                handleMeCommand(clean)
                return
            }
            "/8ball" -> {
                handleEightBall(clean)
                return
            }
            "/fortune" -> {
                handleFortune()
                return
            }
            "/sing" -> {
                handleSing(socialTarget(parts))
                return
            }
            "/roll" -> {
                handleDiceRoll(clean)
                return
            }
            // Status commands: announce in the room AND really change my
            // presence status (users/{uid}.presenceStatus), so the 🟠 / 🔴 / 🟢
            // dot changes in the user list, profile and friends list too.
            "/brb", "/away", "/afk", "/busy", "/back", "/online" -> {
                val newStatus = when (command) {
                    "/back", "/online" -> "ONLINE"
                    "/busy" -> "BUSY"
                    else -> "AWAY"
                }
                currentUid?.let { uid ->
                    appDb.collection("users").document(uid).update(
                        mapOf(
                            "presenceStatus" to newStatus,
                            "statusUpdatedAt" to FieldValue.serverTimestamp()
                        )
                    )
                }
                rawPresenceStatusInRoom = newStatus
                socialAction(command, socialTarget(parts))
                return
            }
            "/hug", "/kiss", "/love", "/heart", "/cuddle", "/pat",
            "/poke", "/tickle", "/highfive", "/hfive", "/wink", "/blush", "/slap",
            "/hold", "/boo",
            "/laugh", "/cry", "/dance", "/wave", "/smile", "/angry",
            "/scare", "/surprise", "/clap", "/cheer", "/bro", "/sis", "/friend",
            "/bestie", "/respect", "/sorry", "/thanks", "/thank", "/welcome", "/birthday",
            "/goodmorning", "/goodnight", "/goodafternoon", "/goodevening",
            "/gn", "/gm", "/ga", "/ge", "/ty", "/hbd", "/gl", "/rose", "/flower", "/cake", "/coffee",
            "/chocolate", "/diamond", "/ring", "/crown", "/teddy", "/present",
            "/hi", "/hello", "/bye", "/sleep", "/wb",
            "/jump", "/run", "/welcomeall",
            "/beibei", "/challenge", "/champion", "/cheers", "/frenzy",
            "/go", "/gold", "/huanhuan", "/jingjing", "/lose", "/luck",
            "/medal", "/nini", "/proud", "/record", "/taunt", "/torch",
            "/win", "/winner", "/yingying",
            "/goal", "/penalty", "/freekick", "/offside", "/handball",
            "/red", "/yellow" -> {
                socialAction(command, socialTarget(parts))
                return
            }
        }

        // Management commands are checked before mute/silence.
        // Betting is also checked before mute/silence so mute never disables betting.
        when (command) {
            "/k", "/kick" -> {
                if (canKickHere) {
                    if (parts.size >= 2) kickPrivateRoomUser(parts[1])
                } else if (canVoteKick) {
                    if (parts.size >= 2) callVoteKick("vote", parts[1])
                } else if (isRoomAdmin || isRoomMod) {
                    if (parts.size >= 2) kickUser(parts[1])
                }
                return
            }
            "/bump" -> {
                if (parts.size >= 2) bumpUser(parts[1])
                else appendLocalChatMessage("$roomName: Usage: /bump username")
                return
            }
            "/m", "/mute" -> {
                // Private rooms: the owner, Super Mods and Mods may mute too.
                if ((roomIsUserRoom && canModeratePrivate) || isPublicRoomMod) {
                    if (parts.size >= 2) mutePrivateRoomUser(parts[1], true)
                    else appendLocalChatMessage("$roomName: Usage: /mute username")
                } else if (isRoomAdmin || isRoomMod) {
                    if (parts.size >= 2) setUserModeration(parts[1], muted = true)
                }
                return
            }
            "/um", "/unmute" -> {
                if ((roomIsUserRoom && canModeratePrivate) || isPublicRoomMod) {
                    if (parts.size >= 2) mutePrivateRoomUser(parts[1], false)
                    else appendLocalChatMessage("$roomName: Usage: /unmute username")
                } else if (isRoomAdmin || isRoomMod) {
                    if (parts.size >= 2) setUserModeration(parts[1], muted = false)
                }
                return
            }
            "/b", "/ban" -> {
                if (roomIsUserRoom && canModeratePrivate) {
                    if (parts.size >= 2) banPrivateRoomUser(parts[1], true)
                } else if ((isRoomAdmin || isRoomMod) && parts.size >= 2) {
                    setUserModeration(parts[1], banned = true)
                }
                return
            }
            "/modhelp", "/modcommands" -> {
                val lines = mutableListOf<String>()
                if (canKickHere) lines.add("/kick name   /bump name")
                else if (canVoteKick) lines.add("/kick name  (starts / joins a kick vote)")
                if (isRoomAdmin || isRoomMod || canModeratePrivate) {
                    lines.add("/ban name" + (if (isRoomAdmin || canModeratePrivate) "   /unban name" else ""))
                }
                if (isRoomAdmin || isRoomMod || canModerateHere) {
                    lines.add("/lock   /unlock   /silence room   /unsilence room")
                    lines.add("/mute name   /unmute name")
                }
                if (isRoomAdmin || isRoomMod || canManagePrivateRoom) lines.add("/level 0-100   (entry level, 0 = anyone)")
                if (roomIsUserRoom && canManagePrivateRoom) lines.add("/mod name   /dmod name")
                if (!roomIsUserRoom && isOwnerUser) lines.add("/mod name   /dmod name   (mod of this room only)")
                if (canAssignSuperMod) lines.add("/smod name   /dsmod name")
                if (isRoomAdmin) lines.add("/cc   (clear the chat for everyone)")
                if (lines.isEmpty()) {
                    appendLocalChatMessage("$roomName: You have no moderator commands in this room.")
                } else {
                    appendLocalChatMessage("$roomName: Your commands:\n" + lines.joinToString("\n"))
                }
                return
            }
            "/level", "/lvl" -> {
                val wantedLevel = parts.getOrNull(1)?.toIntOrNull()
                if (wantedLevel == null) {
                    appendLocalChatMessage("$roomName: Usage: /level 0-100  (0 = anyone can enter)")
                } else {
                    setRoomEnterLevel(wantedLevel)
                }
                return
            }
            "/ub", "/unban" -> {
                if (roomIsUserRoom && canModeratePrivate) {
                    if (parts.size >= 2) banPrivateRoomUser(parts[1], false)
                } else if (isRoomAdmin && parts.size >= 2) {
                    setUserModeration(parts[1], banned = false)
                }
                return
            }
            "/block" -> {
                if (parts.size >= 2) {
                    val target = parts[1]
                    setBlocked(target, true) { success ->
                        // 🚫 a popup only I see ("You have blocked …!"), not a line in the room
                        if (success) blockPopup = target to true
                        else appendLocalChatMessage("$roomName: Could not block $target. Please try again.")
                    }
                } else {
                    appendLocalChatMessage("$roomName: Usage: /block username")
                }
                return
            }
            "/unblock" -> {
                if (parts.size >= 2) {
                    val target = parts[1]
                    setBlocked(target, false) { success ->
                        if (success) blockPopup = target to false
                        else appendLocalChatMessage("$roomName: Could not unblock $target. Please try again.")
                    }
                } else {
                    appendLocalChatMessage("$roomName: Usage: /unblock username")
                }
                return
            }
            "/mod" -> {
                if (roomIsUserRoom) {
                    if (parts.size >= 2) setPrivateRoomModerator(parts[1], true)
                    else appendLocalChatMessage("$roomName: Usage: /mod username")
                } else if (!isOwnerUser) {
                    appendLocalChatMessage("$roomName: In public rooms only miGlife can make or remove moderators. In your own private room you can use /mod name.")
                } else if (parts.size >= 2) {
                    // 🛡 public room: a mod of THIS room only (app-wide staff is given from Secret)
                    setPublicRoomModerator(parts[1], true)
                } else appendLocalChatMessage("$roomName: Usage: /mod username")
                return
            }
            "/dmod" -> {
                if (roomIsUserRoom) {
                    if (parts.size >= 2) setPrivateRoomModerator(parts[1], false)
                    else appendLocalChatMessage("$roomName: Usage: /dmod username")
                } else if (!isOwnerUser) {
                    appendLocalChatMessage("$roomName: In public rooms only miGlife can make or remove moderators. In your own private room you can use /dmod name.")
                } else if (parts.size >= 2) {
                    setPublicRoomModerator(parts[1], false)
                } else appendLocalChatMessage("$roomName: Usage: /dmod username")
                return
            }
            "/smod" -> {
                if (roomIsUserRoom) {
                    if (parts.size >= 2) setPrivateRoomSuperMod(parts[1], true)
                    else appendLocalChatMessage("$roomName: Usage: /smod username")
                } else {
                    appendLocalChatMessage("$roomName: Super Mods exist only in private rooms.")
                }
                return
            }
            "/dsmod" -> {
                if (roomIsUserRoom) {
                    if (parts.size >= 2) setPrivateRoomSuperMod(parts[1], false)
                    else appendLocalChatMessage("$roomName: Usage: /dsmod username")
                }
                return
            }
            "/cc", "/clearchat" -> {
                if (isRoomAdmin) clearRoomChat()
                return
            }
            "/silence", "/silince" -> {
                if ((isRoomAdmin || isRoomMod || canModerateHere) && parts.getOrNull(1)?.equals("room", true) == true) {
                    setRoomSilence(true)
                }
                return
            }
            "/unsilence", "/unsilince" -> {
                if ((isRoomAdmin || isRoomMod || canModerateHere) && parts.getOrNull(1)?.equals("room", true) == true) {
                    setRoomSilence(false)
                }
                return
            }
            "/lock" -> {
                if (isRoomAdmin || isRoomMod || canModerateHere) setRoomLock(true)
                return
            }
            "/unlock" -> {
                if (isRoomAdmin || isRoomMod || canModerateHere) setRoomLock(false)
                return
            }
            "/gift" -> {
                if (parts.size >= 3) {
                    // Optional "-m <message>" flag lets a gift carry a short
                    // note (emoji included) — everything after "-m" is the
                    // message; everything between the username and "-m"
                    // (or the end, if there's no "-m") is the gift name.
                    val mIndex = parts.indexOfFirst { it.equals("-m", ignoreCase = true) }
                    if (mIndex > 2) {
                        val giftName = parts.subList(2, mIndex).joinToString(" ")
                        val giftMessage = parts.subList((mIndex + 1).coerceAtMost(parts.size), parts.size)
                            .joinToString(" ")
                        sendNamedGift(parts[1], giftName, giftMessage)
                    } else {
                        sendNamedGift(parts[1], parts.drop(2).joinToString(" "))
                    }
                }
                return
            }
            // Friend request: /f <MIG ID>  (the old /fr still works too)
            "/f", "/fr" -> {
                if (parts.size >= 2) sendFriendRequest(parts[1].removePrefix("@"))
                else appendLocalChatMessage("🤝 Usage: /f username — send a friend request")
                return
            }
            // Unfriend: /uf <MIG ID>
            "/uf" -> {
                if (parts.size >= 2) sendUnfriendRequest(parts[1].removePrefix("@"))
                else appendLocalChatMessage("💔 Usage: /uf username — remove a friend")
                return
            }
            "/park" -> {
                val arg = parts.getOrNull(1)?.lowercase(Locale.getDefault())
                if (arg in setOf("cancel", "off", "stop", "end")) cancelRoomPark(roomMediaContext, roomName)
                else if (parts.size >= 2) parkRoom(parts[1])
                else Toast.makeText(roomMediaContext, "Usage: /park <hours> (1-24) · /park cancel", Toast.LENGTH_LONG).show()
                return
            }
            "/unpark" -> {
                cancelRoomPark(roomMediaContext, roomName)
                return
            }
        }

        // ==================== MIG SOCIAL / FUN COMMANDS ====================
        // Social commands are handled locally through the same room chat writer.
        // They do not change coins or moderation state.

        // ==================== CRICKET COMMANDS ====================
        // !start [amount], !j, !d, !players — handled in CricketGame.kt.
        // !review / !drs is handled there too (DRS, 1 per game).
        if (cricketState != null && cricketHandleCommand(cricketState, clean) { appendLocalChatMessage(it) }) {
            return
        }
        if (teenPattiState != null && teenPattiHandleCommand(teenPattiState, clean) { appendLocalChatMessage(it) }) {
            return
        }
        if (ludoState != null && ludoHandleCommand(ludoState, clean) { appendLocalChatMessage(it) }) {
            return
        }
        if (royaleState != null && royaleHandleCommand(royaleState, clean) { appendLocalChatMessage(it) }) {
            return
        }
        if (tnState != null && twentyNineHandleCommand(tnState, clean) { appendLocalChatMessage(it) }) {
            return
        }
        if (triviaState != null && triviaHandleCommand(triviaState, clean) { appendLocalChatMessage(it) }) {
            return
        }
        if (numGuessState != null && numGuessHandleCommand(numGuessState, clean) { appendLocalChatMessage(it) }) {
            return
        }
        if (horseRaceState != null && horseHandleCommand(horseRaceState, clean) { appendLocalChatMessage(it) }) {
            return
        }
        if (liarDiceState != null && liarDiceHandleCommand(liarDiceState, clean) { appendLocalChatMessage(it) }) {
            return
        }
        if (royalTreasureState != null && royalTreasureHandleCommand(royalTreasureState, clean) { appendLocalChatMessage(it) }) {
            return
        }
        if (triviaState == null && clean.trim().startsWith("!trivia", ignoreCase = true)) {
            appendLocalChatMessage("🧠 Trivia Bot is not on in this room — type /bot trivia to switch it on (chat rooms only).")
            return
        }
        if (luxuryBetState != null && luxuryBetHandleCommand(luxuryBetState, clean)) {
            return
        }

        // ==================== 🤖 ROOM BOTS ====================
        // /bot lowcard · /bot cricket — ANYBODY switches a game bot on in a
        // public or private chat room; the full game then runs there for
        // everyone (!start, !j, …).
        // /bot stop — switches it off. While a game is running only app
        // Admin / Staff / Super Admin or the private room's owner may stop
        // it (the server refunds everyone). roomBotControl checks the same
        // rules on the server — this only gives a quick, friendly answer.
        Regex("^/bot(?:\\s+(\\S+))?$", RegexOption.IGNORE_CASE).find(clean.trim())?.let { m ->
            val arg = m.groupValues[1].lowercase(Locale.getDefault())
            fun botLabel(bot: String?) = when (bot) { "cricket" -> "Cricket Bot"; "trivia" -> "Trivia Bot"; else -> "LowCard Bot" }
            if (arg !in setOf("lowcard", "cricket", "trivia", "stop")) {
                appendLocalChatMessage("🤖 Use /bot lowcard, /bot cricket or /bot trivia to add a game bot, /bot stop to remove it.")
                return
            }
            // chat rooms only (public or private) — never inside a game room
            // (also every extra game table "… #2", and the 🧠 Trivia room)
            val inGameRoom = roomName.trim().replace(Regex(" #\\d+$"), "").endsWith(" official", ignoreCase = true) ||
                    roomName.startsWith("🎰 Luxury Bet") || roomName.startsWith(TN_FREE_ROOM) || roomName.startsWith(LUDO_FREE_ROOM)
            if (inGameRoom) {
                appendLocalChatMessage("🤖 Game bots can be added only in chat rooms (public or private), not in game rooms.")
                return
            }
            val activeBot = roomActiveBot
            val which: String
            val act: String
            if (arg == "stop") {
                // activeBot can be null when this phone couldn't read room_bots —
                // the server then stops whichever bot is on (or says none is).
                val gameRunning = when (activeBot) {
                    "lowcard" -> lowCardState?.running == true
                    "cricket" -> cricketState?.running == true
                    "trivia" -> triviaState?.running == true
                    else -> false
                }
                val canStopRunningGame = isAdminStaff || (roomIsUserRoom && isThisRoomOwner)
                if (gameRunning && !canStopRunningGame) {
                    appendLocalChatMessage(
                        "${botLabel(activeBot)}: A game is running. Only Admin, Staff, Super Admin or the room owner can stop it."
                    )
                    return
                }
                which = activeBot.orEmpty()
                act = "stop"
            } else {
                if (activeBot != null && activeBot != arg) {
                    appendLocalChatMessage("${botLabel(activeBot)} is already on in this room. Type /bot stop first.")
                    return
                }
                which = arg
                act = "start"
            }
            migFunctions().getHttpsCallable("roomBotControl")
                .call(mapOf("roomId" to roomName, "bot" to which, "action" to act))
                .addOnSuccessListener { r ->
                    val res = r.data as? Map<*, *>
                    // Show the game box right away from the server's answer —
                    // don't depend only on the room_bots listener.
                    when {
                        act == "start" -> roomActiveBot = which
                        res?.get("stopped") != null -> roomActiveBot = null
                    }
                    if (res?.get("already") == true) {
                        appendLocalChatMessage("${botLabel(which)}: already on in this room.")
                    }
                }
                .addOnFailureListener { e ->
                    val why = (e as? com.google.firebase.functions.FirebaseFunctionsException)?.message
                        ?: e.localizedMessage ?: "Could not change the bot."
                    appendLocalChatMessage(if (which.isBlank()) "🤖 $why" else "${botLabel(which)}: $why")
                }
            return
        }
        // The old /start lowcard · /stop cricket … commands are gone.
        if (Regex("^/(start|stop)\\s+(lowcard|cricket)$", RegexOption.IGNORE_CASE).matches(clean.trim())) {
            appendLocalChatMessage("🤖 This command changed — use /bot lowcard, /bot cricket or /bot stop.")
            return
        }

        // ==================== LOWCARD COMMANDS ====================
        // !start [amount], !j, !d, !players, !bet — handled in LowCardGame.kt.
        if (lowCardState != null && lowCardHandleCommand(lowCardState, clean)) {
            return
        }

        // Betting remains available while muted or while the room is silenced.
        if (clean.startsWith("!b ", ignoreCase = true)) {
            val betParts = clean.split(Regex("\\s+"))
            if (betParts.size >= 3) {
                val characterText = betParts[1].lowercase(Locale.getDefault())
                val amount = betParts[2].toIntOrNull()
                val matched = PhantomCodes[characterText]
                if (matched != null && amount != null && amount > 0) {
                    placeBet(matched, amount)
                } else {
                    appendLocalChatMessage("$botName: Invalid bet. Example: !b c 500")
                }
            } else {
                // Previously silent — e.g. "!b chor" (missing the amount)
                // just did nothing at all, with no feedback that anything
                // was wrong.
                appendLocalChatMessage("$botName: Invalid bet. Example: !b c 500")
            }
            return
        }

        if (clean.equals("!start", ignoreCase = true)) {
            if (!botRunning && isPhantomOfficialRoom && currentUid != null) {
                migFunctions().getHttpsCallable("startLuxuryRound")
                    .call(emptyMap<String, Any>())
                    .addOnSuccessListener { result ->
                        @Suppress("UNCHECKED_CAST")
                        val data = result.data as? Map<String, Any?> ?: emptyMap()
                        if (data["claimed"] as? Boolean != true) {
                            appendLocalChatMessage("$botName: A round is already running.")
                            return@addOnSuccessListener
                        }
                        roomGameRef.get().addOnSuccessListener { doc ->
                            roundNumber = (doc.getLong("roundNumber") ?: 0L).toInt()
                            controllerUid = doc.getString("controllerUid")
                            botRunning = doc.getBoolean("botRunning") ?: false
                            phase = doc.getString("phase") ?: "IDLE"
                            updatePresenceActivity("🎮 Luxury Bot • Hosting")
                            localRoundRequest += 1
                        }
                    }
                    .addOnFailureListener { error ->
                        appendLocalChatMessage(
                            "$botName: Could not start the bot. ${error.localizedMessage ?: "Please try again."}"
                        )
                    }
            }
            return
        }

        if (clean.equals("!stop", ignoreCase = true)) {
            if (isAdminStaff) adminStopRunningBot()
            return
        }

        // 📢 /announcement_off and /announce off both turn the announcement off
        if (clean.equals("/announcement_off", ignoreCase = true)) {
            setRoomAnnouncement("")
            return
        }

        // only "/announcement" itself, then a space (not "/announcement_off" etc.)
        if (clean.startsWith("/announcement", ignoreCase = true) &&
            (clean.length == "/announcement".length || clean["/announcement".length].isWhitespace())) {
            val rest = clean.removePrefix("/announcement").trim()
            // "off" / "stop" / "clear" all remove the banner for everyone —
            // also for people who enter the room later.
            if (rest.lowercase(Locale.getDefault()) in setOf("off", "stop", "clear")) {
                setRoomAnnouncement("")
            } else if (rest.isNotBlank()) {
                setRoomAnnouncement(rest)
            }
            return
        }

        // /announce <message> <minutes> — same room banner as
        // /announcement, but with an optional auto-expiry, and "off"
        // instead of "stop" to clear it early.
        // only "/announce" itself, then a space (not "/announce_off" etc.)
        if (clean.startsWith("/announce", ignoreCase = true) &&
            (clean.length == "/announce".length || clean["/announce".length].isWhitespace())) {
            val rest = clean.removePrefix("/announce").trim()
            if (rest.lowercase(Locale.getDefault()) in setOf("off", "stop", "clear")) {
                setRoomAnnouncement("")
            } else if (rest.isNotBlank()) {
                val restParts = rest.split(Regex("\\s+"))
                val durationMinutes = restParts.lastOrNull()?.toIntOrNull()
                if (durationMinutes != null && durationMinutes > 0 && restParts.size > 1) {
                    // 📢 keep the announcement's own lines (only the minutes at the end come off)
                    val message = rest.substring(0, rest.lastIndexOf(restParts.last())).trimEnd()
                    setRoomAnnouncement(message, durationMinutes)
                } else {
                    setRoomAnnouncement(rest)
                }
            }
            return
        }

        // /broadcast is the "shown once" counterpart to /announcement's
        // "stays until turned off": both are admin/mod-only and both use
        // a gold-bordered, 📢-prefixed look, but styled distinctly so
        // the two are never confused — /announcement stays transparent
        // with just a border (pinned banner), /broadcast gets a solid
        // gold background (one-time message). /broadcast also just
        // posts a single message that scrolls into chat history like
        // any other message — it does NOT pin a persistent banner
        // (that's setRoomAnnouncement, used by /announcement above) and
        // does NOT touch the site-wide "announcements" collection
        // (that's the separate Explore > Announcements feature /
        // once-per-session login popup, migwith-only there too).
        if (clean.startsWith("/broadcast", ignoreCase = true)) {
            val message = clean.removePrefix("/broadcast").trim()
            if (message.isBlank()) {
                appendLocalChatMessage("$username: Usage: /broadcast message")
            } else if (!isRoomAdmin && !isRoomMod && !(roomIsUserRoom && (isThisRoomOwner || isPrivateSuperMod))) {
                // 📢 Broadcast: app admin / staff, and in a PRIVATE room its Owner
                // and Super Mods — NOT plain Mods.
                appendLocalChatMessage("$username: Only the room's Owner, Super Mods or staff can /broadcast.")
            } else {
                appendChatMessage("📢 $message", messageType = "broadcast")
            }
            return
        }

        // /luxconfig ... — founder-only live edit of Luxury Bot's
        // sequence config (see handleLuxConfigCommand above).
        if (clean.startsWith("/luxconfig", ignoreCase = true)) {
            handleLuxConfigCommand(clean)
            return
        }

        // Color Shop request review — /colorrequests to list, then
        // /approvecolor <id> (founder-only) or /rejectcolor <id>.
        if (clean.startsWith("/colorrequests", ignoreCase = true)) {
            listColorPurchaseRequests()
            return
        }
        if (clean.startsWith("/approvecolor", ignoreCase = true)) {
            val requestId = clean.removePrefix("/approvecolor").trim()
            if (requestId.isBlank()) {
                appendLocalChatMessage("$username: Usage: /approvecolor <requestId>")
            } else {
                approveColorRequest(requestId)
            }
            return
        }
        if (clean.startsWith("/rejectcolor", ignoreCase = true)) {
            val requestId = clean.removePrefix("/rejectcolor").trim()
            if (requestId.isBlank()) {
                appendLocalChatMessage("$username: Usage: /rejectcolor <requestId>")
            } else {
                rejectColorRequest(requestId)
            }
            return
        }

        // /pick [code] — Lucky Voucher claim.
        if (clean.startsWith("/pick", ignoreCase = true)) {
            val code = clean.removePrefix("/pick").trim()
            if (code.isBlank()) {
                appendLocalChatMessage("$username: Usage: /pick [code]")
            } else {
                pickVoucherCode(code)
            }
            return
        }

        // /seeddescriptions — one-time: fills every public room's Room Info description
        // with its built-in welcome text (room-admin only).
        if (clean.equals("/seeddescriptions", ignoreCase = true)) {
            seedPublicRoomDescriptions()
            return
        }

        // /description <text> — sets this room's description directly
        // from chat (room-admin only, same as the room-edit dialog).
        if (clean.startsWith("/description", ignoreCase = true)) {
            val text = clean.removePrefix("/description").trim()
            if (text.isBlank()) {
                appendLocalChatMessage("$username: Usage: /description your text here")
            } else {
                setRoomDescriptionCommand(text)
            }
            return
        }

        // /invite <username> — nudges someone to check out this room.
        if (clean.startsWith("/invite", ignoreCase = true)) {
            val target = clean.removePrefix("/invite").trim()
            if (target.isBlank()) {
                appendLocalChatMessage("$username: Usage: /invite username")
            } else {
                inviteUserToRoom(target)
            }
            return
        }

        // Mute and Silence Room affect chat only.
        if (isMuted || (isRoomSilenced && !isRoomAdmin && !isRoomMod && !canModerateHere)) {
            appendChatMessage(
                if (isMuted) "🔇 You are muted in this room."
                else "🔇 This room is currently silenced."
            )
            return
        }

        currentUid?.let { awardUserXp(db, it, 2L, "chat_message", 15_000L) }
        // the quote keeps only the replied line: an older "↩ name: …" quote line is dropped, so replies never nest
        val replyQuote = replyingToMessage?.let { (sender, snippet) ->
            "↩ $sender: ${snippet.replaceFirst(Regex("^↩ [^\\n]*\\n"), "")}\n"
        }.orEmpty()
        // 🧠 Trivia: a chat line while a question is open is also sent as an answer.
        triviaState?.let { triviaMaybeAnswer(it, clean) }
        // 🚪 Not in the room (my spot is gone, e.g. "has left" from another phone):
        // nothing is sent, the room says so. An invisible user has no spot by design.
        val spotUid = currentUid
        if (spotUid == null || isInvisibleInRoom) {
            appendChatMessage("$username: $replyQuote$clean")
        } else {
            appDb.collection("room_presence").document(roomName).collection("users").document(spotUid)
                .get(com.google.firebase.firestore.Source.SERVER)
                .addOnSuccessListener { spot ->
                    // a spot with no name is only the chat's entryMarker, not a real spot
                    if (spot.exists() && !spot.getString("username").isNullOrBlank()) {
                        appendChatMessage("$username: $replyQuote$clean")
                    } else if (!session.presenceConfirmed) {
                        // 🐞 2026-12-05 (miglife's video): right after entering / Rejoin the spot
                        // is written only after a few server checks (up to ~15 s on a slow
                        // line). A line sent in that moment used to say "You are not in this
                        // room" AND cancel the spot being written — so every Rejoin + send
                        // looped back out. Now the line waits for this visit's spot, then goes.
                        giftShowerScope.launch {
                            var waited = 0
                            while (!session.presenceConfirmed && waited < 4_000 && !autoLeftRoom) {
                                delay(300L); waited += 300
                            }
                            // 🐞 2026-12-05 (2nd video): after a long time away the entry could stay
                            // stuck and never write the spot ("still entering" for ever, only
                            // Logout helped). Now the line writes my spot itself, then goes —
                            // and "has entered" follows if this visit was never announced.
                            if (!session.presenceConfirmed && !autoLeftRoom && !removedFromRoom && !roomClosedElsewhere) {
                                val visit = session.presenceVisitId ?: newPresenceVisitId()
                                val ok = runCatching {
                                    appDb.collection("room_presence").document(roomName)
                                        .collection("users").document(spotUid)
                                        .set(
                                            mapOf(
                                                "uid" to spotUid,
                                                "username" to username,
                                                "activity" to currentActivity,
                                                "level" to myLevelForPresence,
                                                "levelBadgeIcon" to myBadgeIconForPresence,
                                                "shopBadges" to myShopBadgesForPresence,
                                                "presenceStatus" to myPresenceStatusInRoom,
                                                "lastSeen" to FieldValue.serverTimestamp(),
                                                "deviceId" to myRoomDeviceId,
                                                "visitId" to visit
                                            ),
                                            com.google.firebase.firestore.SetOptions.merge()
                                        ).awaitTask()
                                }
                                if (ok.isSuccess) {
                                    session.presenceVisitId = visit
                                    session.presenceConfirmed = true
                                    // starts the heartbeat and the "has entered" line (if not posted yet)
                                    if (roomPresenceExistedBeforeThisSession == null) roomPresenceExistedBeforeThisSession = false
                                } else {
                                    val code = (ok.exceptionOrNull() as? com.google.firebase.firestore.FirebaseFirestoreException)?.code
                                    appendLocalChatMessage(
                                        if (code == com.google.firebase.firestore.FirebaseFirestoreException.Code.PERMISSION_DENIED)
                                            "Message not sent — you can't enter $roomName right now (kicked less than 30 minutes ago?)."
                                        else "Message not sent. Please check your connection and try again. (${code?.name ?: "error"})"
                                    )
                                }
                            }
                            if (session.presenceConfirmed) {
                                appendChatMessage("$username: $replyQuote$clean")
                            }
                        }
                    } else {
                        // Same as the web: the whole room is covered by "You are not in this room"
                        appendLocalChatMessage("$roomName : You are not in $roomName chat room")
                        autoLeftRoom = true
                    }
                }
                .addOnFailureListener { e ->
                    // 🩺 2026-11-25: the reason in brackets (UNAVAILABLE = this phone can't reach the
                    // server; PERMISSION_DENIED = refused), so a "no internet" report can be told apart
                    val why = (e as? com.google.firebase.firestore.FirebaseFirestoreException)?.code?.name ?: e.javaClass.simpleName
                    appendLocalChatMessage("Message not sent. Please check your connection and try again. ($why)")
                }
        }
        replyingToMessage = null
    }

    // Label, icon and one-line description for each admin/mod action.
    // Shown at the top of the participants page when that action is armed,
    // so tapping a name always shows what it's about to do.
    val adminActionInfo: Map<String, Triple<String, String, String>> = mapOf(
        "addsmod" to Triple("🌟", "Add Super Mod", "Tap a participant to make them a Super Mod of this room."),
        "unsmod" to Triple("🛑", "Remove Super Mod", "Tap a participant to remove their Super Mod role."),
        "addmod" to Triple("⭐", "Add Mod", "Tap a participant to make them a room moderator."),
        "unmod" to Triple("🛑", "Unmod", "Tap a participant to remove their moderator role."),
        "kick" to Triple("👢", "Kick", "Tap a participant to remove them from the room."),
        "ban" to Triple("🚫", "Ban", "Tap a participant to ban them from this room."),
        "unban" to Triple("🔓", "Unban", "Tap a participant to lift a room ban."),
        "mute" to Triple("🔇", "Mute", "Tap a participant to mute their chat."),
        "unmute" to Triple("🔊", "Unmute", "Tap a participant to unmute their chat.")
    )

    // Runs the currently armed admin/mod action on the tapped participant.
    // Each branch re-checks permissions internally (setUserRole/setUserModeration/kickUser).
    fun runAdminAction(action: String, target: String) {
        when (action) {
            "addsmod" -> setPrivateRoomSuperMod(target, true)
            "unsmod" -> setPrivateRoomSuperMod(target, false)
            "addmod" -> if (roomIsUserRoom) setPrivateRoomModerator(target, true) else setPublicRoomModerator(target, true)
            "unmod" -> if (roomIsUserRoom) setPrivateRoomModerator(target, false) else setPublicRoomModerator(target, false)
            "kick" -> if (roomIsUserRoom || isPublicRoomMod) kickPrivateRoomUser(target) else kickUser(target)
            "ban" -> if (roomIsUserRoom) banPrivateRoomUser(target, true) else setUserModeration(target, banned = true)
            "unban" -> if (roomIsUserRoom) banPrivateRoomUser(target, false) else setUserModeration(target, banned = false)
            "mute" -> if (isPublicRoomMod) mutePrivateRoomUser(target, true) else setUserModeration(target, muted = true)
            "unmute" -> if (isPublicRoomMod) mutePrivateRoomUser(target, false) else setUserModeration(target, muted = false)
        }
    }

    voucherWinAmount?.let { amount ->
        AlertDialog(
            onDismissRequest = { voucherWinAmount = null },
            title = { Text("🎉 You Won!") },
            text = { Text("You won the Lucky Voucher draw — $amount coins are in your wallet!") },
            confirmButton = {
                Button(onClick = { voucherWinAmount = null }) { Text("OK") }
            }
        )
    }

    voucherPickError?.let { errorMessage ->
        val popupTitle = when {
            errorMessage.contains("already picked", ignoreCase = true) -> "😢 Already Claimed"
            errorMessage.contains("expired", ignoreCase = true) || errorMessage.contains("Time's up", ignoreCase = true) -> "⏰ Time's Up"
            errorMessage.contains("doesn't match", ignoreCase = true) -> "❌ Wrong Code"
            else -> "🎁 Voucher"
        }
        AlertDialog(
            onDismissRequest = { voucherPickError = null },
            title = { Text(popupTitle) },
            text = { Text(errorMessage) },
            confirmButton = {
                Button(onClick = { voucherPickError = null }) { Text("OK") }
            }
        )
    }

    if (showBanDialog) {
        ChatRoomWarningDialog(tone = "ban", roomName = roomName) {
            showBanDialog = false
            // really leave: close this room's tab (onBack kept it open,
            // so the banned person stayed in the room)
            onLeaveRoom()
        }
    }

    // 👢 Kick user — a list of names from the bottom. Without kick rights (and with
    // public kick off) a tap only says "Public kick is disabled for this room".
    if (showPrivateKickPicker) {
        RoomKickSheet(
            names = roomUsernames.filter { !it.equals(username, ignoreCase = true) },
            colorFor = { name ->
                if (isMainFounderName(name)) Gold
                else roomRoleColor(roomUserRoles[name.lowercase(Locale.getDefault())].orEmpty())
            },
            onDismiss = { showPrivateKickPicker = false }
        ) { name ->
            // Not allowed → only a short note; the list stays open (like the reference).
            when {
                !canKickHere && !canVoteKick ->
                    Toast.makeText(
                        roomMediaContext,
                        if (roomIsUserRoom) "You are not authorized to kick him" else "Public kick is disabled for this room",
                        Toast.LENGTH_SHORT
                    ).show()
                privateTargetProtected(name) ->
                    Toast.makeText(roomMediaContext, "You are not authorized to kick him", Toast.LENGTH_SHORT).show()
                canKickHere -> {
                    showPrivateKickPicker = false
                    kickPrivateRoomUser(name)
                }
                else -> {
                    showPrivateKickPicker = false
                    callVoteKick("vote", name)
                }
            }
        }
    }

    if (showNotInRoomDialog) {
        NotInRoomDialog { showNotInRoomDialog = false }
    }

    // When a vote's 60 seconds are over, the phones tell the server so it can end the
    // vote as failed (once) and say so in the room.
    val finalizedVotes = remember { mutableSetOf<String>() }
    LaunchedEffect(roomName) {
        // snapshotFlow: read the ticking clock outside composition, so a running vote
        // does not re-run the whole room screen every second.
        snapshotFlow { activeKickVotes to kickVoteNow }.collect { (votes, nowMs) ->
            votes.forEach { runningVote ->
                val voteKey = runningVote.target.lowercase(Locale.getDefault()) + "@" + runningVote.expiresAtMillis
                if (nowMs > runningVote.expiresAtMillis + 800L && finalizedVotes.add(voteKey)) {
                    luxuryBotScope.launch {
                        delay((0..2_500).random().toLong())
                        callVoteKick("finalize", runningVote.target)
                    }
                }
            }
        }
    }

    // ONE PLACE PER ROOM: the same ID entered this room on another phone / the
    // web after this phone → this phone's tab closes (the spot stays theirs).
    DisposableEffect(roomName, currentUid, isInvisibleInRoom, presenceEntryResolved) {
        val uid = currentUid
        val registration = if (uid != null && !isInvisibleInRoom && presenceEntryResolved) {
            appDb.collection("room_presence").document(roomName)
                .collection("users").document(uid)
                .addSnapshotListener { doc, _ ->
                    val other = doc?.takeIf { it.exists() }?.getString("deviceId").orEmpty()
                    if (other.isNotBlank() && other != myRoomDeviceId) roomClosedElsewhere = true
                }
        } else null
        onDispose { registration?.remove() }
    }

    if (roomClosedElsewhere) {
        AlertDialog(
            onDismissRequest = { },
            title = { Text("📱 Opened somewhere else") },
            text = { Text("You opened this room on another phone or on the web, so it was closed here.") },
            confirmButton = {
                Button(onClick = { onClosedElsewhere() }) { Text("OK") }
            }
        )
    }

    if (showKickDialog) {
        ChatRoomWarningDialog(
            tone = if (wasBumped) "bump" else "kick",
            roomName = roomName,
            minutesLeft = kickMinutesLeft,
            totalMinutes = KICK_MINUTES
        ) {
            showKickDialog = false
            targetUserDoc(username).set(
                mapOf(
                    "kicked" to false,
                    "bumped" to false,
                    "updatedAt" to FieldValue.serverTimestamp()
                ),
                com.google.firebase.firestore.SetOptions.merge()
            )
            // really leave: close this room's tab (onBack kept it open,
            // so the kicked person stayed in the room)
            onLeaveRoom()
        }
    }

    roundResultPopup?.let { (popupRound, wonAmount, betAmount) ->
        LaunchedEffect(popupRound) {
            delay(4_000L)
            roundResultPopup = null
        }
        androidx.compose.ui.window.Dialog(onDismissRequest = { roundResultPopup = null }) {
            val didWin = wonAmount > 0L
            Column(
                modifier = Modifier
                    .widthIn(max = 230.dp)
                    .clip(RoundedCornerShape(22.dp))
                    .background(
                        Brush.verticalGradient(
                            if (didWin) listOf(Color(0xFF1E7A4A), Color(0xFF0A3D26))
                            else listOf(themed(0xFF3B4A6B), themed(0xFF1B2540))
                        )
                    )
                    .border(
                        1.2.dp,
                        Brush.linearGradient(listOf(Gold, themedSurface(0xFFFFE29A), Gold)),
                        RoundedCornerShape(22.dp)
                    )
                    .clickable { roundResultPopup = null }
                    .padding(horizontal = 20.dp, vertical = 16.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(if (didWin) "🎉" else "🎲", fontSize = 30.sp)
                Text(
                    if (didWin) "YOU WON" else "NO WIN THIS ROUND",
                    color = themed(0xFFCFE3FF),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 1.4.sp
                )
                if (didWin) {
                    Text(
                        "+" + String.format(Locale.US, "%,d", wonAmount),
                        color = Color(0xFFFFE29A),
                        fontSize = 26.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Text("coins", color = Color.White.copy(alpha = 0.75f), fontSize = 12.sp)
                }
                Text(
                    "Round #$popupRound · your bet " + String.format(Locale.US, "%,d", betAmount),
                    color = Color.White.copy(alpha = 0.7f),
                    fontSize = 11.sp
                )
            }
        }
    }

    balanceDialogText?.let { balanceText ->
        // 💰 Neon Ring balance card, tap anywhere to close (BalanceRing.kt).
        androidx.compose.ui.window.Dialog(onDismissRequest = { balanceDialogText = null }) {
            NeonBalanceCard(
                balance = balanceDialogValue,
                level = balanceDialogLevel,
                xp = balanceDialogXp,
                error = if (balanceDialogValue == null && balanceText != "Checking...") balanceText else null,
                onClose = { balanceDialogText = null }
            )
        }
    }

    // 🌈 miglife's name in the chat moves through the rainbow. Only lines
    // written by miglife read this value, so only they redraw.
    // 🔋 Runs only when a rainbow-name line is in the chat and the app is open.
    val miglifeRainbowShift = rememberRainbowShift(chatMessages)

    Box(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .then(
                    // 🫧 Glass theme: clear WHITE glass — no blue / pink, just soft white
                    // light spots on a pale neutral base under a see-through white layer
                    if (glassUiOn() && !AppAppearance.palette.dark) Modifier.drawBehind {
                        drawRect(Color(0xFFECEEF2))
                        listOf(Triple(0.25f, 0.25f, 0.30f), Triple(0.75f, 0.45f, 0.35f), Triple(0.35f, 0.75f, 0.30f)).forEach { (x, y, r) ->
                            val c = androidx.compose.ui.geometry.Offset(size.width * x, size.height * y)
                            val rad = size.width * r
                            drawCircle(
                                Brush.radialGradient(listOf(Color.White, Color.Transparent), center = c, radius = rad),
                                radius = rad, center = c
                            )
                        }
                        drawRect(Color.White.copy(alpha = 0.50f))
                    } else Modifier.background(RoomSky)
                )
        ) {
            // ---- "@" (mention), "/gift", "/f", "/fr", "/uf" name lists ----
            // They open as a half-width card on the LEFT of the chat, as tall
            // as the chat (never over the message box), like the web.
            // @ mention / "/gift" / "/feel" lists: worked out in roomPickState() (outside this
            // function, which is near the JVM's method-size limit)
            val pick = roomPickState(message, username, roomUsernames, feelChoices, feelSelfPick)
            LaunchedEffect(pick.feelTyped) {
                if (!pick.feelTyped) feelSelfPick = false
                else if (feelChoices.isEmpty()) feelChoices = FeelCatalog.load()
            }

            // The list shown (the /gift list wins over "@"), and its round photos
            // (10 names per query).
            val pickerNames = if (pick.giftCandidates.isNotEmpty()) pick.giftCandidates else pick.mentionSuggestions
            LaunchedEffect(pickerNames.joinToString(",")) {
                val missing = pickerNames.filter { !giftListPhotos.containsKey(it) }
                missing.chunked(10).forEach { chunk ->
                    runCatching {
                        val snap = appDb.collection("profiles").whereIn("username", chunk).get().awaitTask()
                        val found = snap.documents.associate { d ->
                            d.getString("username").orEmpty() to userProfileImageUrl(d)
                        }
                        giftListPhotos = giftListPhotos + chunk.associateWith { found[it].orEmpty() }
                    }
                }
            }

            // Chat list + the "⬇ new messages" pill floating over its bottom.
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
            ) {
                // ⚡ ONE text measurer for every chat line (each line used to create
                // its own — a lot of extra work while scrolling and swiping).
                val sharedChatTextMeasurer = androidx.compose.ui.text.rememberTextMeasurer()
                LazyColumn(
                    state = chatListState,
                    // 🧱 Bottom-anchored list: see "THE WALL" below.
                    reverseLayout = true,
                    userScrollEnabled = true,
                    modifier = Modifier
                        .graphicsLayer { alpha = if (chatRevealed) 1f else 0f }
                        .fillMaxSize(),
                    contentPadding = PaddingValues(
                        horizontal = 10.dp,
                        vertical = 7.dp
                    ),
                    // Few lines (empty room): they still start at the top.
                    verticalArrangement = Arrangement.spacedBy(4.dp, Alignment.Top)
                ) {
                    // (Below the 📢 announcement.) Game rooms: a live bot line for whoever is in the room —
                    // "game is running, !j to join" while a game is taking
                    // players, otherwise "type !start". People who enter after a
                    // game was started never saw the original announcement.
                    // Shown ONLY to someone who has no line from this bot in their
                    // chat yet (they came in after the bot / game was started).
                    // Everyone who was there sees the bot's start message in the
                    // normal chat flow, where it was posted — it is never pulled
                    // up to the top for them.
                    val statusBotPrefix = gameRoomStatusLine?.substringBefore(":")?.let { "$it:" }

                    val botAlreadyInFeed = statusBotPrefix != null &&
                        chatMessages.any { line ->
                            val l = line.trimStart()
                            l.startsWith(statusBotPrefix, ignoreCase = true) ||
                                l.contains(" $statusBotPrefix", ignoreCase = true)
                        }

                    // 🧱 THE WALL (reverseLayout): the list is built from the BOTTOM up —
                    // newest line first (item 0, sitting right on top of the boxes / text
                    // bar), the room cards last (at the very top). So when a box opens,
                    // grows, or the keyboard comes up, the newest lines stay glued to the
                    // box's top edge — nothing can slide underneath it any more.
                    val activeLiveBetMessage = liveBetMessage
                    if (activeLiveBetMessage != null &&
                        (!showOwnBetMessages || isMyBettingMessage(activeLiveBetMessage))
                    ) {
                        item(key = "live-bot-room-message") {
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                colors = CardDefaults.cardColors(
                                    containerColor = themedSurface(0xFFE6F2FA)
                                ),
                                shape = RoundedCornerShape(9.dp)
                            ) {
                                val liveShown = stripLuxuryGhost(activeLiveBetMessage)
                                val liveStyledText = buildAnnotatedString {
                                    val label = "Luxury Bot"
                                    var from = 0
                                    while (from < liveShown.length) {
                                        val index = liveShown.indexOf(label, from, ignoreCase = true)
                                        if (index < 0) {
                                            append(liveShown.substring(from))
                                            break
                                        }
                                        // Only "Luxury Bot:" (WITH the colon) gets colored —
                                        // same rule as the other two copies of this logic.
                                        val isPrefixWithColon = liveShown.getOrNull(index + label.length) == ':'
                                        append(liveShown.substring(from, index))
                                        if (isPrefixWithColon) {
                                            withStyle(
                                                SpanStyle(
                                                    color = Color(0xFFE91E63),
                                                    fontWeight = FontWeight.Bold
                                                )
                                            ) { append(liveShown.substring(index, index + label.length)) }
                                        } else {
                                            append(liveShown.substring(index, index + label.length))
                                        }
                                        from = index + label.length
                                    }
                                }
                                Column(modifier = Modifier.padding(10.dp)) {
                                    Text(
                                        text = liveStyledText,
                                        color = MigInk,
                                        fontSize = 15.sp,
                                        lineHeight = 18.sp,
                                        fontWeight = FontWeight.Medium
                                    )
                                    Text(
                                        text = currentRoomTime(),
                                        modifier = Modifier.fillMaxWidth(),
                                        color = Color(0xFF8A8A8A),
                                        fontSize = 9.sp,
                                        textAlign = androidx.compose.ui.text.style.TextAlign.End
                                    )
                                }
                            }
                        }
                    }

                    // FIX (blank gaps in Eye mode / hidden game lines): hidden
                    // messages used to be skipped INSIDE the item, which still
                    // left an empty item plus its 4dp list gap behind — dozens of
                    // hidden bets added up to a big empty space in the chat. They
                    // are now removed from the list BEFORE it is drawn. Each item
                    // keeps its ORIGINAL index (colors, types, gift names are
                    // looked up by it).
                    val visibleChatMessages = chatMessages.withIndex().filter { (_, t) ->
                        !tpHideChatLine(roomName, t) && !tnHideChatLine(roomName, t) &&
                            !ludoHideChatLine(roomName, t) &&
                            !(royaleHideBetLines && roomName == ROYALE_OFFICIAL_ROOM &&
                                t.startsWith("MIG Royale Bot:") && t.contains("coins on the table")) &&
                            !(royaleHideGameLines && roomName == ROYALE_OFFICIAL_ROOM && t.startsWith("MIG Royale Bot:")) &&
                            !(showOwnBetMessages && isBettingMessage(t) && !isMyBettingMessage(t)) &&
                            !chatHideBotLine(t, roomName, username) &&   // 🤖 "Bot messages: Hide"
                            !chatHideGiftShowerLine(t) &&   // 🎁 "Hide Gift Showers" (⋮ menu)
                            !t.contains("Fair round — cards were locked before betting")   // 🔒 hidden (miglife asked)
                    }
                    val reversedVisible = visibleChatMessages.asReversed()
                    // 🍀 where each Lucky User was announced in this chat (name → line index):
                    // their lines BEFORE that keep the old colour, only later lines turn pink.
                    val luckySeq = LuckyAnnounceIndex.sequence(chatMessages)
                    fun luckyPinkAt(key: String, lineIndex: Int): Boolean =
                        luckySeq.lastOrNull { it.second <= lineIndex }?.first == key
                    itemsIndexed(
                        // reverseLayout: the NEWEST line is item 0 (at the bottom).
                        reversedVisible,
                        // Messages are only ever appended here, never reordered
                        // or inserted in the middle, so the ORIGINAL index alone is a
                        // stable identity for each item across recompositions.
                        // Without ANY key, LazyColumn fell back to plain slot
                        // position for identity, which — combined with its own
                        // implicit item-placement animation — could visibly
                        // overlap two bubbles that arrived in quick succession
                        // (e.g. "Result" immediately followed by "Game over")
                        // instead of settling into their own separate slots.
                        key = { _, message -> message.index },
                        // lines of the same kind reuse each other's layout while scrolling
                        contentType = { _, message -> chatMessageTypes.getOrNull(message.index) ?: "chat" }
                    ) { listPos, indexedMessage ->
                        val index = indexedMessage.index
                        // 🚫 a Mentor (💼) is never a Merchant: older "has entered / left" lines lose the 🛒
                        val text = indexedMessage.value.let { t ->
                            if (t.contains("💼") && t.contains("🛒") && (t.endsWith(" has entered.") || t.endsWith(" has left.")))
                                t.replace(" 🛒", "").replace("🛒", "") else t
                        }
                        // ⚙ "Hide game messages" in the Teen Patti table menu.
                        if (tpHideChatLine(roomName, text) || tnHideChatLine(roomName, text)) {
                            return@itemsIndexed
                        }
                        if (ludoHideChatLine(roomName, text)) {
                            return@itemsIndexed
                        }
                        // 👑 MIG Royale 💬 toggle: hide only the bet lines, keep results.
                        if (royaleHideBetLines && roomName == ROYALE_OFFICIAL_ROOM &&
                            text.startsWith("MIG Royale Bot:") && text.contains("coins on the table")
                        ) {
                            return@itemsIndexed
                        }
                        val messageColor = chatMessageColors.getOrNull(index)
                        val messageType = chatMessageTypes.getOrNull(index) ?: "chat"
                        val isSocialCommand = messageType == "social"
                        val isGiftCommand = messageType == "gift"
                        val messageGiftName = chatMessageGiftNames.getOrNull(index)
                        val isMeCommand = messageType == "me"
                        val isBroadcast = messageType == "broadcast"
                        val isFriendRequest = messageType == "friend_request"
                        // 📢 "<< life has set the announcement to … >>": a pink card across the chat
                        val isAnnouncementLine = messageType == "announcement"
                        // 🔊 SoundMig line: the green card (tap → hear it again)
                        if (messageType == "sound") {
                            val sid = chatMessageIds.getOrNull(index).orEmpty()
                            RoomSoundCard(text, chatSoundUrls[sid].orEmpty())
                            return@itemsIndexed
                        }
                        val chatBubbleMaxWidth = (androidx.compose.ui.platform.LocalConfiguration.current.screenWidthDp * 0.85f).dp
                        val isBetting = isBettingMessage(text)
                        if (showOwnBetMessages && isBetting && !isMyBettingMessage(text)) {
                            return@itemsIndexed
                        }
                        // Wide-bubble treatment: bet confirmations ("Bets: ...")
                        // and every other Luxury Bot system message that's more
                        // than a short one-liner (round-open, calculating,
                        // result/payout listing, game-over, idle welcome) — all
                        // of these used to stay capped at the narrow 280dp width
                        // meant for a short chat line, wrapping awkwardly
                        // instead of reading across close to full width like
                        // the reference bot's messages do.
                        val isBid = text.contains("Bets:") ||
                                (text.contains("is OPEN!") && text.contains("Characters:")) ||
                                text.contains("Calculating result") ||
                                text.contains("👻 Luxury Bot: Result") ||
                                // 🎰 Luxury Bet's Result: same wide bubble + blue text.
                                text.contains("🎰 Luxury Bet: Result") ||
                                text.contains("🎰 Luxury Bet: Rolling Dice") ||
                                text.contains("Game over. Type !start") ||
                                text.contains("Luxury Bot is here!") ||
                                text.contains("Could not settle this round") ||
                                text.contains("Earnings aggregation could not be finalized") ||
                                // Independent of the "👻 Luxury Bot: Result" prefix
                                // match above — belt-and-suspenders after this exact
                                // message kept testing narrower than its neighbors
                                // despite every other check on the prefix coming back
                                // clean. This line is unique to a Result message with
                                // no payout, so matching on it directly can't miss
                                // for any reason the prefix match might.
                                text.contains("No winning bet was placed")
                        val isLowCardMessage = text.startsWith("LowCard Bot:")
                        // Any game bot line ("Teen Patti Bot: …", "Cricket Bot: …",
                        // "Ludo Bot: …", "LowCard Bot: …", Luxury Bot …) — shown as a
                        // full-width bubble across the chat.
                        val isGameBotMessage = text.substringBefore(":", "").trim().let { sender ->
                            sender.length in 4..40 && sender.endsWith(" Bot")
                        }
                        // Lucky Voucher drop announcement — full-width pink bubble,
                        // matched by keyword since the exact wording is composed
                        // server-side by dropLuckyVouchers. Deliberately excludes
                        // the "You won ... coins!" / "Usage: /pick" lines, which
                        // never contain the word "voucher".
                        // only the server's drop line ("…to pick the voucher [code]… Type /pick"), not a chat line that just says "voucher"
                        val isVoucherDrop = text.contains("pick the voucher", ignoreCase = true) || text.contains("Type /pick", ignoreCase = true)
                        // ⏰ "Room : You have been auto left …" / "Room : You are not in Room chat room":
                        // a plain full-width line (no card), the room's name in red.
                        val isOutOfRoomNote = text.startsWith("$roomName : You have been auto left") ||
                                text.startsWith("$roomName : You are not in ") ||
                                // 🛡 mig33-style moderation lines: same look (room name red & bold)
                                (messageType == "moderation" && text.startsWith("$roomName : "))

                        // Single source of truth for "who sent this" — used for both
                        // bubble alignment (right for own, left for others) AND
                        // hiding/coloring the sender ID below. Computed once here so
                        // the two never disagree.
                        val msgFirstWord = text
                            .substringBefore(":")
                            .trim()
                            .ifBlank {
                                text.substringBefore(" ").trim().trimEnd(':')
                            }
                        val msgColon = text.indexOf(":")
                        val msgSenderName =
                            if (msgColon > 0) text.substring(0, msgColon).trim()
                            else msgFirstWord
                        // BUG FIX ("has entered" sat on the right for user "bangladesh"
                        // in the Bangladesh room): room-authored lines start with the
                        // ROOM's name ("Bangladesh: icon [27] has entered."), so when a
                        // username equals the room name they looked like OUR message.
                        // Entry / leave / room notices are never anyone's own message.
                        val msgType = chatMessageTypes.getOrNull(index).orEmpty()
                        val isRoomAuthoredLine = msgSenderName.equals(roomName, ignoreCase = true) && (
                            msgType == "room_entry" || msgType == "room_leave" || msgType == "moderation" ||
                                text.endsWith(" has entered.", ignoreCase = true) ||
                                text.endsWith(" has left.", ignoreCase = true)
                            )
                        val isOwnMessage =
                            msgColon > 0 && !isRoomAuthoredLine &&
                                    msgSenderName.equals(username, ignoreCase = true)
                        // In the bot game rooms (LowCard Official, Luxury Bot
                        // Official), every message — including this device's
                        // own — sits on the LEFT like everyone else's, instead
                        // of the usual "own message on the right" chat style.
                        // Only alignment/side is affected here; own messages
                        // still hide their own name and keep every other
                        // own-message behavior (see the other isOwnMessage
                        // checks below) unchanged.
                        // CHANGED: own messages now sit on the RIGHT in EVERY room,
                        // game rooms included (they used to stay on the left there).
                        // Everyone else's lines stay on the left.
                        // 📟 Classic style: every line on the left, classic style.
                        // 🎨 Modern Light / Dark: flat text lines — every line on the left, no bubbles
                        // 👉 2026-11-25: my own lines on the RIGHT again (flat, no bubble), everyone else's on the left
                        // (the Classic style keeps every line on the left)
                        val alignAsOwnMessage = isOwnMessage && !AppAppearance.isClassic
                        // 🤖 one panel behind each run of lines from the same bot
                        // (reverseLayout: the line ABOVE on screen is the next item)
                        val lineBotKey = chatBotKey(text, roomName)
                        val botJoinAbove = lineBotKey != null &&
                            reversedVisible.getOrNull(listPos + 1)?.let { chatBotKey(it.value, roomName) } == lineBotKey
                        val botJoinBelow = lineBotKey != null &&
                            reversedVisible.getOrNull(listPos - 1)?.let { chatBotKey(it.value, roomName) } == lineBotKey

                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                // MIG Royale lines are plain chat lines (like the reference), not a grouped bubble
                                .botGroupBackdrop(if (roomName == ROYALE_OFFICIAL_ROOM) null else lineBotKey, botJoinAbove, botJoinBelow, AppAppearance.palette.dark),
                            contentAlignment = when {
                                isSocialCommand || isGiftCommand -> Alignment.Center
                                isMeCommand -> Alignment.CenterStart
                                alignAsOwnMessage -> Alignment.CenterEnd
                                else -> Alignment.CenterStart
                            }
                        ) {
                            // Lucky User announcement (pickBangladeshLuckyUser) gets its
                            // own celebration card instead of a plain bot bubble.
                            if (text.startsWith("🍀 Lucky Bot:")) {
                                LuckyUserAnnounceCard(
                                    text = text,
                                    time = chatMessageTimes.getOrElse(index) { currentRoomTime() }
                                )
                                return@Box
                            }
                            val messageBody = if (msgColon > 0) text.substring(msgColon + 1).trim() else text
                            // The quote stores the REAL name (everyone reads the same text);
                            // "You" is only how it is shown on the writer's own phone.
                            val replySenderLabel = msgSenderName
                            val replyQuoteLine: String?
                            // The ghost emoji is kept in the stored text (room ID and bot
                            // detection rely on it) but never shown on screen.
                            // "miglife" is always SHOWN as "miGlife" (same length, so every
                            // position worked out on the stored text still lines up).
                            val displayText = brandMiglife(stripLuxuryGhost(if (messageBody.startsWith("↩ ") && messageBody.contains("\n")) {
                                val newlineIdx = messageBody.indexOf("\n")
                                replyQuoteLine = messageBody.substring(2, newlineIdx)
                                "$msgSenderName: ${messageBody.substring(newlineIdx + 1)}"
                            } else {
                                replyQuoteLine = null
                                text
                            }))
                            // Room enter/left system lines never get the react/copy
                            // picker — there's nothing to react to or copy on a
                            // "username [level] has entered/left" notice.
                            val isRoomEnterOrLeaveLine = displayText.contains(":") &&
                                    (displayText.endsWith(" has entered.", ignoreCase = true) ||
                                            displayText.endsWith(" has left.", ignoreCase = true))
                            // Reactions AND reply are both for real messages someone
                            // typed — Luxury Bot round updates, LowCard Bot, Lucky
                            // Voucher drops, and room enter/left notices are all
                            // automated announcements with no one to react to or
                            // reply to, so long-press/swipe are no-ops on them.
                            // 🎁 A single gift line CAN get reactions — a Gift Shower can't.
                            val isGiftShowerLine = isGiftCommand && text.contains("GIFT SHOWER")
                            val isReactable = !isRoomEnterOrLeaveLine && !isBid && !isGiftShowerLine &&
                                    !isLowCardMessage && !isVoucherDrop && !isBroadcast && !isFriendRequest &&
                                    !text.trimStart().startsWith("👻") && !text.startsWith("Cricket Bot:") &&
                                    !text.startsWith("Teen Patti Bot:")
                            // Swipe left-to-right opens reply — gated strictly on isReactable, so it
                            // never fires over a gift/bet/system message (those aren't reply-able at
                            // all, on purpose). Text, photo and voice bubbles can all be swiped.
                            // A plain mutableFloatStateOf, not an Animatable, for the live drag value:
                            // horizontalDrag's onDrag callback below is NOT a suspend lambda, so it can
                            // only write a plain state var, not call a suspend Animatable method. The
                            // Animatable is used only afterwards, for the snap-back animation, which
                            // does run inside the suspend gesture scope.
                            var swipeOffsetPx by remember(index) { mutableFloatStateOf(0f) }
                            // Restricted-suspension fix: awaitEachGesture runs inside
                            // AwaitPointerEventScope, a @RestrictsSuspension scope that
                            // only allows that scope's own suspend functions (awaitFirstDown,
                            // horizontalDrag, etc.) to be called directly inside it.
                            // Animatable.animateTo() is a suspend function from OUTSIDE that
                            // scope, so it can't be called there directly — it must be
                            // launched on a separate CoroutineScope instead.
                            val swipeAnimationScope = rememberCoroutineScope()
                            // Swipe-to-reply (WhatsApp style) now covers photo and voice
                            // bubbles too — the long-press "↩ Reply" button was removed.
                            val swipeImageUrl = chatMessageImageUrls.getOrNull(index)
                            val swipeAudioUrl = chatMessageAudioUrls.getOrNull(index)
                            // /me and social commands (hug, slap …) can still get emoji
                            // reactions, but not a reply.
                            // Game rooms: swipe-to-reply works on PEOPLE's lines only
                            // (sender is a normal MIG ID, which starts with a letter or
                            // digit). Bot lines (🎰 Luxury Bet, 👻 …, "… Bot") are never
                            // repliable, so a right-swipe on them still slides rooms.
                            val gameLineSender = text.substringBefore(":", "").trim()
                            val isPersonLineInGameRoom = isOwnMessage || (
                                    gameLineSender.isNotEmpty() && gameLineSender.length <= 40 &&
                                            gameLineSender.first().isLetterOrDigit() &&
                                            !isGameBotMessage)
                            // ↩ you reply to OTHER people — never to your own line
                            // web parity: you can reply to your own text too (not to gift / me / social lines)
                            val canSwipeReply = isReactable && !isGiftCommand && !isMeCommand && !isSocialCommand &&
                                    (messageBody.isNotBlank() || swipeImageUrl != null || swipeAudioUrl != null) &&
                                    (!isGameRoomLeftChat || isPersonLineInGameRoom)
                            val swipeHaptics = androidx.compose.ui.platform.LocalHapticFeedback.current
                            // ↩ 2026-12-01 (miglife picked A+B): reply is easy again — DOUBLE-TAP a line,
                            // or long-press → ↩ Reply (the hold-then-pull swipe still works too)
                            val replyNudgePx = with(androidx.compose.ui.platform.LocalDensity.current) { 44.dp.toPx() }
                            val startReplyHere: () -> Unit = {
                                // 🎬 2026-12-03 (miglife picked B): the line nudges right showing ↩, then
                                // springs back — you SEE that reply started (also from the long-press menu)
                                swipeAnimationScope.launch {
                                    Animatable(swipeOffsetPx).animateTo(replyNudgePx, tween(120)) { swipeOffsetPx = value }
                                    Animatable(swipeOffsetPx).animateTo(0f, spring(dampingRatio = 0.55f, stiffness = 500f)) { swipeOffsetPx = value }
                                }
                                val ownText = if (messageBody.startsWith("↩ ") && messageBody.contains("\n"))
                                    messageBody.substringAfter("\n").trim() else messageBody
                                val snippet = when {
                                    swipeImageUrl != null -> if (messageType == "sticker") "🎨 Sticker" else "📷 Photo"
                                    swipeAudioUrl != null -> "🎤 Voice message"
                                    ownText.length > 60 -> ownText.take(60) + "…"
                                    else -> ownText
                                }
                                replyingToMessage = replySenderLabel to snippet
                                swipeHaptics.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.LongPress)
                                RoomFront.focus(roomName)
                            }
                            val swipeTextMeasurer = sharedChatTextMeasurer   // one for the whole list (was one per message)
                            val swipeIconColor = MigLinkBlue
                            val swipeIconBg = themedSurface(0xFFDCEBFB)
                            var swipeThresholdPx by remember(index) { mutableFloatStateOf(1f) }
                            val outerReactions = chatMessageReactions.getOrNull(index) ?: emptyMap()
                            // 🟠 someone wrote "@me" in this line: an orange highlight + bar (same as the web)
                            val mentionsMe = !isOwnMessage && !isRoomAuthoredLine && msgColon > 0 &&
                                chatLineAtMentionsMe(text, username)
                            Column(
                                horizontalAlignment = when {
                                    // gift / voucher / social cards start at the same left edge as every line
                                    isSocialCommand || isGiftCommand -> Alignment.Start
                                    alignAsOwnMessage -> Alignment.End
                                    else -> Alignment.Start
                                }
                            ) {
                            // Reaction emotes sit OUTSIDE the message bubble, right
                            // above it, as plain emoji + count (no bubble behind them).
                            if (outerReactions.isNotEmpty()) {
                                Row(
                                    modifier = Modifier
                                        .align(if (alignAsOwnMessage) Alignment.End else Alignment.Start)
                                        .padding(horizontal = 6.dp, vertical = 2.dp),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    outerReactions.forEach { (emoji, uids) ->
                                        val reactedByMe = currentUid != null && uids.contains(currentUid)
                                        // 👥 anyone can see who reacted (miglife, 2026-11)
                                        var chipBounds by remember { mutableStateOf<androidx.compose.ui.geometry.Rect?>(null) }
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            modifier = Modifier
                                                .onGloballyPositioned { chipBounds = it.boundsInWindow() }
                                                .clickable {
                                                    reactionViewerAnchor = chipBounds
                                                    reactionViewerEmoji = emoji
                                                    reactionViewerUids = uids
                                                }
                                        ) {
                                            // the emoji wiggles; the count stays still
                                            ReactionShakeEmoji(emoji, fontSize = 13.sp, shakeKey = uids.size)
                                            Text(
                                                " ${uids.size}",
                                                fontSize = 13.sp,
                                                lineHeight = 16.sp,
                                                color = if (reactedByMe) MigLinkBlue else MigMuted,
                                                fontWeight = if (reactedByMe) FontWeight.Bold else FontWeight.Normal
                                            )
                                        }
                                    }
                                }
                            }
                                    replyQuoteLine?.let { quote ->
                                        val quoteColon = quote.indexOf(":")
                                        val quoteSender = if (quoteColon > 0) quote.substring(0, quoteColon).trim() else ""
                                        val quoteSnippet = if (quoteColon > 0) quote.substring(quoteColon + 1).trim() else quote
                                        // "You" in a quote means the person who wrote the reply.
                                        val quoteAuthor = if (quoteSender.equals("You", true)) msgSenderName else quoteSender
                                        // Quote shows the author in the SAME colour as their chat name.
                                        val quoteBarColor = chatNameColorOf(quoteAuthor, ignoreLucky = true)
                                        Row(
                                            modifier = Modifier
                                                // 🏷 an attached tab above the reply bubble: rounded on top, flush at the bottom, name colour glow
                                                .align(if (alignAsOwnMessage) Alignment.End else Alignment.Start)
                                                .padding(horizontal = 10.dp)
                                                .clip(RoundedCornerShape(topStart = 12.dp, topEnd = 12.dp, bottomStart = 2.dp, bottomEnd = 2.dp))
                                                .background(Brush.horizontalGradient(listOf(quoteBarColor.copy(alpha = 0.18f), Color.White.copy(alpha = 0.95f))))
                                                .padding(horizontal = 8.dp, vertical = 5.dp)
                                                .clickable {
                                                    // Find the original: the newest earlier message
                                                    // from that sender whose text starts the same.
                                                    val want = quoteSnippet.removeSuffix("…").trim()
                                                    var target = -1
                                                    for (k in index - 1 downTo 0) {
                                                        val line = chatMessages.getOrNull(k) ?: continue
                                                        val c = line.indexOf(":")
                                                        if (c <= 0) continue
                                                        if (!line.substring(0, c).trim().equals(quoteAuthor, true)) continue
                                                        var body = line.substring(c + 1).trim()
                                                        if (body.startsWith("↩ ") && body.contains("\n")) body = body.substringAfter("\n").trim()
                                                        val isMedia = want == "📷 Photo" || want == "🎤 Voice message"
                                                        if (isMedia || body.startsWith(want) || want.startsWith(body.take(40))) {
                                                            target = k
                                                            break
                                                        }
                                                    }
                                                    if (target >= 0) {
                                                        // reverseLayout: list position = (live card, if shown) +
                                                        // how many visible lines are NEWER than the target.
                                                        val liveShown = if (activeLiveBetMessage != null &&
                                                            (!showOwnBetMessages || isMyBettingMessage(activeLiveBetMessage))
                                                        ) 1 else 0
                                                        val pos = visibleChatMessages.indexOfFirst { it.index == target }
                                                        val lazyIdx = if (pos >= 0) liveShown + (visibleChatMessages.size - 1 - pos) else -1
                                                        replyJumpScope.launch {
                                                            if (lazyIdx >= 0) chatListState.animateScrollToItem(lazyIdx)
                                                            highlightedMsgIndex = target
                                                            delay(1800)
                                                            if (highlightedMsgIndex == target) highlightedMsgIndex = null
                                                        }
                                                    }
                                                }
                                        ) {
                                            Text("↩ ", color = Color(0xFF1B2430), fontSize = 12.sp, maxLines = 1)
                                            Text(
                                                text = (if (quoteSender.equals("You", true) || quoteSender.equals(username, true)) "You" else quoteSender) + ":",
                                                color = quoteBarColor,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.Bold,
                                                maxLines = 1
                                            )
                                            Spacer(Modifier.width(4.dp))
                                            // Emote codes (;m18, :) …) show as the emote picture.
                                            ReplyQuoteEmoteText(
                                                text = quoteSnippet,
                                                color = Color(0xFF1B2430),
                                                fontSize = 12,
                                                maxLines = 1
                                            )
                                        }
                                        Spacer(Modifier.height(6.dp))
                                    }
                            Card(
                                modifier = Modifier
                                    .offset { IntOffset(swipeOffsetPx.roundToInt(), 0) }
                                    // 🫧 6D bubbles (web parity): stacked depth under each chat bubble
                                    .then(
                                        if (!isRoomAuthoredLine && !isGiftCommand && !isSocialCommand && !isVoucherDrop && !isBid && !isGameBotMessage)
                                            // 🍃 own bubble: mint depth, like the web (#B8E6D3 / #A3DBC4) instead of the dark navy edge
                                            Modifier.stackedDepth(9.dp, if (alignAsOwnMessage) Color(0xFFA3DBC4) else Color(0xFF9FB4D4))
                                        else Modifier
                                    )
                                    .drawWithContent {
                                        drawContent()
                                        if (mentionsMe) {
                                            drawRect(Color(0x24FF8A00))
                                            drawRect(Color(0xFFFF8A00), size = androidx.compose.ui.geometry.Size(3.dp.toPx(), size.height))
                                        }
                                        if (highlightedMsgIndex == index) {
                                            // 🟡 2026-12-03: the original line glows yellow with a gold edge (tap a quote → here)
                                            drawRect(Color(0x66FFD54F))
                                            drawRect(Color(0xFFF6C343), size = androidx.compose.ui.geometry.Size(3.dp.toPx(), size.height))
                                        }
                                    }
                                    // The ↩ icon fades in, in the gap the bubble leaves on its left
                                    // while being dragged, and turns solid once the swipe is far
                                    // enough to open reply.
                                    .drawBehind {
                                        if (swipeOffsetPx > 1f) {
                                            val progress = (swipeOffsetPx / swipeThresholdPx).coerceIn(0f, 1f)
                                            val radius = 15.dp.toPx() * (0.6f + 0.4f * progress)
                                            val center = androidx.compose.ui.geometry.Offset(
                                                x = -swipeOffsetPx / 2f,
                                                y = size.height / 2f
                                            )
                                            drawCircle(color = swipeIconBg, radius = radius, center = center, alpha = progress)
                                            val layout = swipeTextMeasurer.measure(
                                                "↩",
                                                style = androidx.compose.ui.text.TextStyle(
                                                    color = swipeIconColor,
                                                    fontSize = 16.sp,
                                                    fontWeight = FontWeight.Bold
                                                )
                                            )
                                            drawText(
                                                textLayoutResult = layout,
                                                topLeft = androidx.compose.ui.geometry.Offset(
                                                    center.x - layout.size.width / 2f,
                                                    center.y - layout.size.height / 2f
                                                ),
                                                alpha = progress
                                            )
                                        }
                                    }
                                    .pointerInput(index, canSwipeReply, messageBody, swipeImageUrl, swipeAudioUrl, AppAppearance.isClassic) {
                                        // BUG FIX (game rooms "swipe is not smooth"): game-room
                                        // lines are full width now, so a right-swipe almost
                                        // anywhere on the chat landed on a message and was taken
                                        // as swipe-to-REPLY instead of sliding to the previous
                                        // room — it felt stuck / random. In game rooms the
                                        // swipe is left entirely to room sliding; reply there
                                        // is via long-press → ↩ Reply.
                                        // Game rooms now allow it too, but only on people's
                                        // lines (see canSwipeReply) — bot lines still slide rooms.
                                        if (!canSwipeReply) return@pointerInput
                                        val thresholdPx = 68.dp.toPx()   // a little further = fewer accidental replies
                                        val maxDragPx = 110.dp.toPx()
                                        swipeThresholdPx = thresholdPx
                                        // 📟 Full-width lines (Classic / game rooms): the line is
                                        // as wide as the chat, so a swipe on the EMPTY space next
                                        // to a short line or a photo used to open reply instead of
                                        // sliding rooms. Reply now starts only on the message
                                        // itself (its text / photo / voice); empty space slides.
                                        val fullWidthLine = (fullWidthChat &&
                                                !isGiftCommand && !isVoucherDrop && !alignAsOwnMessage) || isGameBotMessage || isBid
                                        val contentLimitPx: Float = if (!fullWidthLine) Float.MAX_VALUE else when {
                                            swipeImageUrl != null -> 200.dp.toPx()
                                            swipeAudioUrl != null -> 270.dp.toPx()
                                            else -> {
                                                val w = swipeTextMeasurer.measure(
                                                    "$replySenderLabel: $messageBody",
                                                    style = androidx.compose.ui.text.TextStyle(fontSize = AppAppearance.chatTextSp.sp),
                                                    constraints = androidx.compose.ui.unit.Constraints(maxWidth = size.width.coerceAtLeast(1))
                                                ).size.width
                                                w + 90.dp.toPx()   // + time stamp and padding
                                            }
                                        }
                                        awaitEachGesture {
                                            val down = awaitFirstDown(requireUnconsumed = false)
                                            if (down.position.x > contentLimitPx) return@awaitEachGesture
                                            // 🧠 SMART swipe-to-reply: only a DELIBERATE right drag
                                            // opens reply. A quick flick (that's how people change
                                            // rooms), a mostly-vertical move (scrolling) or a left
                                            // drag is left alone, so the room pager / list gets it.
                                            var startOverSlop = 0f
                                            val slopPx = viewConfiguration.touchSlop
                                            var moved = androidx.compose.ui.geometry.Offset.Zero
                                            var claimed: androidx.compose.ui.input.pointer.PointerInputChange? = null
                                            // ✋ 2026-11-26 "tab swipe opens reply": reply now needs a HOLD first —
                                            // keep the finger still on the message ~0.2 s (a small buzz), THEN pull
                                            // right. Any swipe that starts moving straight away belongs to the tabs.
                                            // (0.22 s, not more: the long-press menu opens at ~0.4 s, so pulling has room.)
                                            var heldStill = true
                                            withTimeoutOrNull(220L) {
                                                while (heldStill) {
                                                    val ev = awaitPointerEvent()
                                                    val ch = ev.changes.firstOrNull { it.id == down.id }
                                                    if (ch == null || !ch.pressed || ch.isConsumed) { heldStill = false; break }
                                                    moved += ch.positionChange()
                                                    if (kotlin.math.abs(moved.x) > slopPx || kotlin.math.abs(moved.y) > slopPx) heldStill = false
                                                }
                                            }
                                            if (!heldStill) return@awaitEachGesture
                                            swipeHaptics.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.TextHandleMove)
                                            while (claimed == null) {
                                                val ev = awaitPointerEvent()
                                                val ch = ev.changes.firstOrNull { it.id == down.id } ?: return@awaitEachGesture
                                                if (!ch.pressed || ch.isConsumed) return@awaitEachGesture
                                                moved += ch.positionChange()
                                                if (kotlin.math.abs(moved.x) > slopPx || kotlin.math.abs(moved.y) > slopPx) {
                                                    val deliberateRight = moved.x > 0f &&
                                                            kotlin.math.abs(moved.x) > 2f * kotlin.math.abs(moved.y)
                                                    if (!deliberateRight) return@awaitEachGesture
                                                    startOverSlop = moved.x - slopPx
                                                    ch.consume()
                                                    claimed = ch
                                                }
                                            }
                                            val slopChange = claimed ?: return@awaitEachGesture
                                            // BUG FIX (swipe-to-reply never worked): this used to be
                                            // "if (slopChange.positionChange().x <= 0f) return".
                                            // positionChange() is ZERO for a change that was already
                                            // consumed — and the line above consumes it — so EVERY
                                            // swipe stopped right here and nothing happened. The
                                            // IgnoreConsumed version reads the real movement.
                                            if (slopChange.positionChangeIgnoreConsumed().x <= 0f) return@awaitEachGesture
                                            swipeOffsetPx = startOverSlop.coerceIn(0f, maxDragPx)
                                            var buzzed = false
                                            horizontalDrag(slopChange.id) { change ->
                                                swipeOffsetPx = (swipeOffsetPx + change.positionChange().x).coerceIn(0f, maxDragPx)
                                                // One small vibration the moment the swipe is far enough.
                                                if (!buzzed && swipeOffsetPx >= thresholdPx) {
                                                    buzzed = true
                                                    swipeHaptics.performHapticFeedback(
                                                        androidx.compose.ui.hapticfeedback.HapticFeedbackType.LongPress
                                                    )
                                                }
                                                change.consume()
                                            }
                                            if (swipeOffsetPx >= thresholdPx) {
                                                // a reply to a reply quotes only the NEW text, not the old "↩ name: …" line
                                                val ownText = if (messageBody.startsWith("↩ ") && messageBody.contains("\n"))
                                                    messageBody.substringAfter("\n").trim() else messageBody
                                                val snippet = when {
                                                    swipeImageUrl != null -> if (messageType == "sticker") "🎨 Sticker" else "📷 Photo"
                                                    swipeAudioUrl != null -> "🎤 Voice message"
                                                    ownText.length > 60 -> ownText.take(60) + "…"
                                                    else -> ownText
                                                }
                                                replyingToMessage = replySenderLabel to snippet
                                                // ⌨️ the cursor goes straight into the box (keyboard opens) to write the reply
                                                RoomFront.focus(roomName)
                                            }
                                            swipeAnimationScope.launch {
                                                Animatable(swipeOffsetPx).animateTo(0f, tween(150)) {
                                                    swipeOffsetPx = value
                                                }
                                            }
                                        }
                                    }
                                    // isBid used to get a fixed .width(336.dp) so every
                                    // Luxury Bot system message lined up the same —
                                    // but that left a short, payout-less "Result" (or
                                    // "Calculating result...") bubble with a big pale
                                    // empty strip on the right, since its 2-3 short
                                    // lines never fill 336dp. A max-only widthIn fits
                                    // each bubble to its own text instead — a "Bets:"
                                    // line is already close to 336dp so it still reads
                                    // consistently, and short messages now shrink to
                                    // their content instead of trailing off into blank
                                    // space.
                                    .let {
                                        // Game rooms: plain full-width lines, no bubbles.
                                        // (own lines keep a normal right-hand bubble instead)
                                        // 📟 Classic style: plain full-width "name: message" lines in every room.
                                        if (fullWidthChat && !isGiftCommand && !isVoucherDrop && !alignAsOwnMessage) it.fillMaxWidth()
                                        else if (isGameBotMessage || isBid) it.fillMaxWidth()   // 🎰 Luxury Bet lines: full page width
                                        // 📏 gift / voucher cards: the full chat width, so their
                                        // left and right edges line up one under another
                                        else if (isVoucherDrop || isOutOfRoomNote || isAnnouncementLine) it.fillMaxWidth()
                                        // 👥 "has entered / has left" lines: the full chat width, so the badges fit on one row
                                        else if (text.endsWith(" has entered.") || text.endsWith(" has left.")) it.fillMaxWidth()
                                        else if (isBid || isBroadcast || isFriendRequest) it.widthIn(max = 336.dp)
                                        // Gift Shower / social-command bubbles used to
                                        // shrink-wrap to their own (often short, 2-line)
                                        // text, capped at 360dp but centered in the full
                                        // row — which left big empty gaps on both sides
                                        // between the pink bubble and the chat's edges.
                                        // fillMaxWidth(0.94f) instead makes the bubble
                                        // itself nearly as wide as the chat, so the text
                                        // (already left-aligned) has real room and the
                                        // bubble reads as a normal wide announcement
                                        // instead of a narrow floating pill.
                                        else if (isSocialCommand || isGiftCommand) it.fillMaxWidth()
                                        // 💬 a chat bubble may grow to 85% of the screen (same as the web), not 280dp
                                        else it.widthIn(max = chatBubbleMaxWidth)
                                    }
                                    // 🎰 Luxury Bet lines keep the full width (a wrap would shrink
                                    // "Rolling Dice" / "Calculating" bubbles to their text)
                                    .let { m -> if (isGameBotMessage || isBid) m else m.wrapContentWidth(
                                        if (isMeCommand) Alignment.Start
                                        // 🎲 /roll and the other fun "/" command lines sit in the middle
                                        else if (isSocialCommand) Alignment.CenterHorizontally
                                        // 🎁 every gift line (and Gift Shower) sits in the middle too
                                        else if (isGiftCommand) Alignment.CenterHorizontally
                                        else if (alignAsOwnMessage) Alignment.End else Alignment.Start
                                    ) },
                                // NOTE: this Card used to also have a .clickable that
                                // opened reply on ANY tap here — including taps that
                                // landed on the card's padding/margin rather than on
                                // the text itself, where the inner text's own tap
                                // handler never got a chance to run. That was the
                                // real reason a tap could still open reply after
                                // switching the text's own gesture to swipe-to-reply
                                // (see isReactable / detectHorizontalDragGestures
                                // below) — this outer handler kept firing
                                // independently. Removed: reply now opens only via
                                // the swipe gesture on the message text.
                                colors = CardDefaults.cardColors(
                                    containerColor = when {
                                        // Game rooms (Luxury, LowCard, Teen Patti, Ludo,
                                        // Cricket, MIG Royale): no bubble behind chat and
                                        // bot lines — they read as a plain running log,
                                        // like the reference game. Gift / voucher / broadcast
                                        // notices keep their coloured card.
                                        isAnnouncementLine -> Color(0xFFFDDCDC)
                                        fullWidthChat && !isGiftCommand && !isVoucherDrop &&
                                                !isBroadcast && !isFriendRequest && !alignAsOwnMessage -> Color.Transparent
                                        // 🎁 Gift lines: no background — just the pink text on the chat itself
                                        isGiftCommand -> Color.Transparent
                                        // 🎲 /roll and other social lines: red text in the middle, no bubble
                                        isSocialCommand -> Color.Transparent
                                        // 🎟 voucher drop: no background — just its line on the chat, like the gift lines
                                        isVoucherDrop -> Color.Transparent
                                        isOutOfRoomNote -> Color.Transparent
                                        // web style: other people's line is a light bubble, mine a dark one
                                        // 🌙 Dark Night: these pale bubbles turn dark (their text is made light
                                        // there, so light-on-light Luxury Bet lines could not be read)
                                        // 🎨 flat text lines (ROOM_FLAT_LINES): no bubble behind people's lines
                                        !alignAsOwnMessage && !isRoomAuthoredLine && !isGiftCommand && !isSocialCommand && !isVoucherDrop && !isBid -> if (ROOM_FLAT_LINES) Color.Transparent else roomLightBubble(0xFFE7EFF4)
                                        alignAsOwnMessage && !isGiftCommand && !isVoucherDrop && !isSocialCommand -> if (ROOM_FLAT_LINES) Color.Transparent else roomLightBubble(0xFFE3F8F0)   // 🍃 own bubble: light mint
                                        isBid -> if (ROOM_FLAT_LINES) Color.Transparent else roomLightBubble(0xFFE7EFF4)
                                        // Filled gold background (not transparent) so
                                        // /broadcast reads as visually distinct from
                                        // the persistent /announcement banner above —
                                        // /announcement is "until turned off" and
                                        // stays transparent-with-border;  /broadcast
                                        // is "shown once" and gets its own solid
                                        // background here.
                                        isBroadcast -> Color(0xFFFFF1D6)
                                        // A friend request confirmation is a small,
                                        // pleasant "something happened" notice — a
                                        // soft teal fill (trust/connection feel,
                                        // distinct from the gold /broadcast and the
                                        // pink gift bubbles) instead of a plain
                                        // white chat bubble.
                                        isFriendRequest -> Color(0xFFE3F7F0)
                                        // Dark theme: a dark card (with light text below).
                                        else -> if (AppAppearance.palette.dark) MigCardSurface else White
                                    }
                                ),
                                border = if (isBroadcast) BorderStroke(1.dp, Color(0xFFEF9F27))
                                else if (isFriendRequest) BorderStroke(1.dp, Color(0xFF2FBF8F))
                                else null,
                                // 🎰 Luxury Bet lines: rounder corners, like the web (14px)
                                shape = RoundedCornerShape(if (isBid) 14.dp else 9.dp)
                            ) {
                                val timeLabel = chatMessageTimes.getOrElse(index) { currentRoomTime() }

                                // Populated while styledText (below) is built, then
                                // handed to the BasicText call that actually renders
                                // it — this is what makes "/smile" etc. inside a
                                // message body show as the real emote image inline,
                                // instead of just literal text. EmoteAwareText was
                                // built earlier for this but was never actually
                                // wired into a message renderer; this reuses its
                                // ClassicEmoteMap directly inside the existing
                                // mention/highlight builder below instead, so it
                                // doesn't disturb that already-working logic.
                                // keyed on the room text size too: A− / A+ in Settings resizes the emoji at once
                                val messageInlineContent = remember(text, AppAppearance.chatTextSp) {
                                    mutableMapOf<String, InlineTextContent>()
                                }

                                val styledText = buildAnnotatedString {
                                    val senderRole = roomUserRoles[
                                        msgFirstWord.lowercase(Locale.getDefault())
                                    ].orEmpty()

                                    // Admin / Staff / Mentor / Merchant ALWAYS keep their own role
                                    // color, even if they also own Color Shop colors. Everyone
                                    // else shows the color of the last Color Shop color selected.
                                    val senderNameKey = msgFirstWord.lowercase(Locale.getDefault())
                                    val privateSenderColor = privateRoomRoleColorOf(senderNameKey)
                                    val senderRoleColor = when {
                                        luckyPinkAt(senderNameKey, index) ->
                                            luckyColorFor(senderNameKey)
                                        privateSenderColor != null -> privateSenderColor
                                        // migwith and founders look like everyone else (no gold
                                        // "owner" colour) — a founder is only visible to themself.
                                        isMainFounderName(msgFirstWord) ||
                                                senderRole in setOf("owner", "ceo", "executive", "executive_board") ->
                                            roomUserShopColors[senderNameKey] ?: roomRoleColor("user")
                                        senderRole in setOf("admin", "administrator", "superadmin", "staff", "mentor", "merchant", "country_representative", "countryrep", "country_rep") ->
                                            roomRoleColor(senderRole)
                                        else ->
                                            roomUserShopColors[senderNameKey] ?: roomRoleColor(senderRole)
                                    }

                                    val botLabel = "Luxury Bot"
                                    val isRoomEntry = displayText.endsWith(" has entered.", ignoreCase = true)
                                    val isRoomLeave = displayText.endsWith(" has left.", ignoreCase = true)
                                    val roomEntryOrLeave = (isRoomEntry || isRoomLeave) && displayText.contains(":")
                                    var searchFrom = 0

                                    val mentionRegex = ChatMentionRegex
                                    // 🎰 Luxury Bet's own players ("lion 🎰 placed …"): the 🎰 small + light
                                    fun appendHouse(t: String) {
                                        var at = 0
                                        for (m in LuxuryHouseMarkRegex.findAll(t)) {
                                            append(t.substring(at, m.range.first))
                                            append(" ")
                                            withStyle(SpanStyle(fontSize = 0.62.em, color = Color.Black.copy(alpha = 0.38f))) { append("🎰") }
                                            at = m.range.last + 1
                                        }
                                        append(t.substring(at))
                                    }
                                    fun appendWithMentions(segment: String) {
                                        var last = 0
                                        for (match in mentionRegex.findAll(segment)) {
                                            val matchStart = segment.indexOf(match.value, last)
                                            if (matchStart >= 0 && matchStart > last) {
                                                appendHouse(segment.substring(last, matchStart))
                                            }
                                            // 👤 a tap on "@name" opens that person's profile (miglife);
                                            // "@muri." at the end of a sentence: the dot is not the name
                                            val mentionName = match.value.removePrefix("@").trimEnd('.', '-')
                                            if (mentionName.isNotBlank()) pushStringAnnotation(tag = "MENTION", annotation = mentionName)
                                            // 🎨 on my own dark bubble the blue @name was unreadable: a light blue there
                                            withStyle(SpanStyle(color = if (alignAsOwnMessage) Color(0xFF0E7C5A) else MigLinkBlue, fontWeight = FontWeight.Bold)) {
                                                append(match.value)
                                            }
                                            if (mentionName.isNotBlank()) pop()
                                            last = if (matchStart >= 0) matchStart + match.value.length else last + match.value.length
                                        }
                                        if (last < segment.length) {
                                            appendHouse(segment.substring(last))
                                        }
                                    }

                                    // ":)", ":p", etc. anywhere in a message body become
                                    // the real emote image inline, same size as the
                                    // surrounding text. Runs BEFORE appendWithMentions
                                    // on each raw text segment, since mentions and emote
                                    // triggers never overlap the same characters.
                                    fun appendWithEmotes(segment: String) {
                                        var from = 0
                                        // Only a space between two emotes (";f2 ;f2"): they sit
                                        // side by side, no gap (like the web).
                                        var afterEmote = false
                                        // ":/" inside "https://" (and other codes inside a link)
                                        // must stay text, or the link breaks into an emote.
                                        val linkRanges = findRoomLinks(segment).map { (st, en, _) -> st until en }
                                        for (match in EmoteTriggerRegex.findAll(segment)) {
                                            if (linkRanges.any { match.range.first in it }) continue
                                            val commandName = emoteNameForTrigger(match.value) ?: continue
                                            if (!emoteExists(commandName)) continue

                                            val gap = segment.substring(from, match.range.first)
                                            if (!(afterEmote && gap.isNotEmpty() && gap.isBlank())) appendWithMentions(gap)
                                            val slot = "emote_${messageInlineContent.size}"
                                            messageInlineContent[slot] = InlineTextContent(
                                                Placeholder(
                                                    width = emoteInlineSizeSp().sp,
                                                    height = emoteInlineSizeSp().sp,
                                                    placeholderVerticalAlign = PlaceholderVerticalAlign.TextCenter
                                                )
                                            ) {
                                                // still picture, or ✨ animated (Lottie)
                                                EmotePicture(commandName, Modifier.fillMaxSize())
                                            }
                                            appendInlineContent(slot, match.value)
                                            from = match.range.last + 1
                                            afterEmote = true
                                        }
                                        appendWithMentions(segment.substring(from))
                                    }

                                    // Gift announcements are centered and pink, with the
                                    // bracketed "[level]" tags picked out in orange —
                                    // e.g. "<<legend [47] gives a Rose 🌹 to messi [32]!>>"
                                    if (isOutOfRoomNote) {
                                        val cut = displayText.indexOf(" : ")
                                        if (cut > 0) {
                                            // 🛡 moderation lines: the room name in the room's own orange (like "has entered")
                                            val roomNameColor = if (messageType == "moderation") Color(0xFFE6731E) else Color(0xFFD7261E)
                                            withStyle(SpanStyle(color = roomNameColor, fontWeight = FontWeight.Bold)) {
                                                append(displayText.substring(0, cut + 2))
                                            }
                                        }
                                        withStyle(SpanStyle(color = themedInk(0xFF1E2A3B))) {
                                            append(if (cut > 0) displayText.substring(cut + 2) else displayText)
                                        }
                                    } else if (isAnnouncementLine) {
                                        append("📢 ")
                                        // 🙂 emojis in an announcement (👑 ✨ 💙 🛡️ …) are drawn as the same
                                        // pictures as in chat lines — as plain text some of them showed blank
                                        withStyle(SpanStyle(color = Color(0xFF2B2F38))) { appendWithEmotes(displayText) }
                                    } else if (isGiftCommand) {
                                        // 🎨 the same gift shows in a different colour each time (same as the web)
                                        val giftLineColor = giftLineColorFor(chatMessageIds.getOrNull(index).orEmpty().ifBlank { text })
                                        // ONE text size for every gift line. Before, a gift
                                        // with an uploaded picture (miglife, ganja …) was
                                        // written smaller (−1 / normal) than an emoji gift
                                        // (Coffee ☕, Apple 🍎 … at +2), so a gift shower looked
                                        // big-small-big.
                                        // (1 em = the line's own size: the text size + 1, set on
                                        // the whole line below, so the one-line auto-fit can
                                        // shrink a gift line too)
                                        val giftLineSp = androidx.compose.ui.unit.TextUnit(1f, androidx.compose.ui.unit.TextUnitType.Em)
                                        val giftIconForThis = messageGiftName
                                            ?.let { giftIconCache[it.trim().lowercase(Locale.getDefault())] }
                                        val giftImageForThis = messageGiftName
                                            ?.let { giftImageCache[it.trim().lowercase(Locale.getDefault())] }

                                        // Swaps this gift's own icon (not just any
                                        // emoji) for migwith's uploaded picture, when
                                        // one exists — matched by the gift's NAME
                                        // (carried on the message via
                                        // chatMessageGiftNames), not by scanning for
                                        // the character itself, since gift emoji
                                        // repeat across different gifts (🌹 is both
                                        // "Rose" and "Golden Rose", 👑 is both
                                        // "Crown" and "Royal Crown", etc.) — a
                                        // character-only match couldn't tell which
                                        // gift's picture applies.
                                        // Pink gift text — and the miglife emotes (;h1 …) in
                                        // the gift's message drawn as pictures, like chat.
                                        fun appendGiftText(segment: String) {
                                            var from = 0
                                            for (match in EmoteTriggerRegex.findAll(segment)) {
                                                val commandName = emoteNameForTrigger(match.value) ?: continue
                                                if (!emoteExists(commandName)) continue
                                                if (match.range.first > from) {
                                                    withStyle(SpanStyle(color = giftLineColor, fontWeight = FontWeight.Bold, fontSize = giftLineSp)) {
                                                        append(segment.substring(from, match.range.first))
                                                    }
                                                }
                                                val slot = "emote_${messageInlineContent.size}"
                                                messageInlineContent[slot] = InlineTextContent(
                                                    Placeholder(
                                                        width = emoteInlineSizeSp().sp,
                                                        height = emoteInlineSizeSp().sp,
                                                        placeholderVerticalAlign = PlaceholderVerticalAlign.TextCenter
                                                    )
                                                ) {
                                                    EmotePicture(commandName, Modifier.fillMaxSize())
                                                }
                                                appendInlineContent(slot, match.value)
                                                from = match.range.last + 1
                                            }
                                            if (from < segment.length) {
                                                withStyle(SpanStyle(color = giftLineColor, fontWeight = FontWeight.Bold, fontSize = giftLineSp)) {
                                                    append(segment.substring(from))
                                                }
                                            }
                                        }

                                        fun appendGiftSegment(segment: String) {
                                            // 🎁 6D (miglife's pick "A"): the gift icon — picture OR emoji — stands up
                                            if (giftIconForThis != null && segment.contains(giftIconForThis)) {
                                                var from = 0
                                                var idx = segment.indexOf(giftIconForThis, from)
                                                while (idx >= 0) {
                                                    if (idx > from) {
                                                        appendGiftText(segment.substring(from, idx))
                                                    }
                                                    val slot = "gift_${messageInlineContent.size}"
                                                    messageInlineContent[slot] = InlineTextContent(
                                                        Placeholder(
                                                            // 🎁 B (miglife): the gift bigger, on a white 6D tile (2.4 × the
                                                            // line's text for the picture, + the tile and its layers)
                                                            // 🎁 A (miglife): a small tile that fits INSIDE the line (the gift line's
                                                            // lineHeight is 1.75 em, see below) — the big one covered the next line
                                                            width = androidx.compose.ui.unit.TextUnit(1.75f, androidx.compose.ui.unit.TextUnitType.Em),
                                                            height = androidx.compose.ui.unit.TextUnit(1.7f, androidx.compose.ui.unit.TextUnitType.Em),
                                                            placeholderVerticalAlign = PlaceholderVerticalAlign.TextCenter
                                                        )
                                                    ) {
                                                        Box(Modifier.fillMaxSize().giftTile6D(small = true), contentAlignment = Alignment.Center) {
                                                            // a picture that can't load (deleted / bad link) shows the gift's emoji, not an empty tile
                                                            var giftPicFailed by remember(giftImageForThis) { mutableStateOf(false) }
                                                            if (giftImageForThis != null && !giftPicFailed) AsyncImage(
                                                                model = giftImageForThis,
                                                                contentDescription = messageGiftName,
                                                                // the whole picture, not cut into a circle
                                                                modifier = Modifier.fillMaxSize(),
                                                                contentScale = androidx.compose.ui.layout.ContentScale.Fit,
                                                                onError = { giftPicFailed = true }
                                                            ) else androidx.compose.foundation.layout.BoxWithConstraints(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                                                // the emoji as big as the gift's box (a picture would fill it too)
                                                                val emojiSp = with(androidx.compose.ui.platform.LocalDensity.current) { (maxHeight * 0.78f).toSp() }
                                                                Text(giftIconForThis, fontSize = emojiSp, maxLines = 1, softWrap = false)
                                                            }
                                                        }
                                                    }
                                                    appendInlineContent(slot, giftIconForThis)
                                                    from = idx + giftIconForThis.length
                                                    idx = segment.indexOf(giftIconForThis, from)
                                                }
                                                if (from < segment.length) {
                                                    appendGiftText(segment.substring(from))
                                                }
                                            } else {
                                                appendGiftText(segment)
                                            }
                                        }

                                        var cursor = 0
                                        // 🎁 "name[51]" — no space before the level, like the reference
                                        val giftShownText = displayText.replace(" [", "[")
                                        // 💝 every Gift Shower starts with the same 💝 (older lines say 🎁 —
                                        // and when the gift's own icon was 🎁 that turned into the gift's
                                        // picture, so the lines looked different)
                                        val showerHead = Regex("^<<(?:🎁|💝)(?=\\*GIFT SHOWER\\*)").find(giftShownText)
                                        if (showerHead != null) {
                                            appendGiftText("<<💝")
                                            cursor = showerHead.range.last + 1
                                        }
                                        while (cursor < giftShownText.length) {
                                            val openBracket = giftShownText.indexOf('[', cursor)
                                            if (openBracket == -1) {
                                                appendGiftSegment(giftShownText.substring(cursor))
                                                break
                                            }
                                            if (openBracket > cursor) {
                                                appendGiftSegment(giftShownText.substring(cursor, openBracket))
                                            }
                                            val closeBracket = giftShownText.indexOf(']', openBracket)
                                            if (closeBracket == -1) {
                                                appendGiftSegment(giftShownText.substring(openBracket))
                                                break
                                            }
                                            withStyle(
                                                SpanStyle(
                                                    color = giftLineColor,
                                                    fontWeight = FontWeight.Bold,
                                                    fontSize = giftLineSp
                                                )
                                            ) { append(giftShownText.substring(openBracket, closeBracket + 1)) }
                                            cursor = closeBracket + 1
                                        }
                                        searchFrom = displayText.length
                                        // Lucky Voucher drop announcement — only the
                                        // leading "RoomName:" prefix is black, the rest
                                        // of the announcement stays pink. No further
                                        // username/mention parsing (this is a room-wide
                                        // system announcement, not a user's own chat
                                        // line).
                                    } else if (isVoucherDrop) {
                                        val colonIdx = displayText.indexOf(": ")
                                        if (colonIdx >= 0) {
                                            withStyle(SpanStyle(color = Color(0xFFF0A576))) {
                                                append(displayText.substring(0, colonIdx + 1))
                                            }
                                            withStyle(SpanStyle(color = Color(0xFFF48FC2))) {
                                                append(displayText.substring(colonIdx + 1))
                                            }
                                        } else {
                                            // 🏷 The server writes the drop without a name in front:
                                            // show the room's name first ("Bangladesh: Hurray! …"),
                                            // in the same orange as the "has entered" lines.
                                            withStyle(SpanStyle(color = Color(0xFFE6731E), fontWeight = FontWeight.Bold)) {
                                                append("$roomName: ")
                                            }
                                            withStyle(SpanStyle(color = Color(0xFFF48FC2))) {
                                                append(displayText)
                                            }
                                        }
                                        searchFrom = displayText.length
                                        // Social commands are centered and now render in a single
                                        // red color (previously rainbow — see appendRainbow above,
                                        // still used elsewhere if needed).
                                    } else if (isSocialCommand) {
                                        withStyle(SpanStyle(color = Red, fontWeight = FontWeight.Bold)) {
                                            append(displayText)
                                        }
                                        searchFrom = displayText.length
                                    } else {
                                        // THE ACTUAL FIX for "time shows above my own
                                        // message instead of at the end of the last
                                        // line": own messages used to get the
                                        // timestamp PREPENDED before the text here,
                                        // pushing it onto its own line whenever the
                                        // message wrapped to 2+ lines. The trailing
                                        // append further below now runs for every
                                        // message regardless of sender, so it wraps
                                        // naturally to the end of the last line.

                                        if (isMeCommand) {
                                            val meColon = displayText.indexOf(":")
                                            // THE ACTUAL BUG: when /me has no action text, the
                                            // posted message is just the bare username (e.g.
                                            // "legend") with no colon at all. The old code below
                                            // still unconditionally appended meName + ": " +
                                            // meAction — with no colon in the text, meName AND
                                            // meAction both fell back to the whole string, so
                                            // "legend" rendered as "legend: legend". Only build
                                            // the "name: action" shape when a colon is actually
                                            // present; otherwise render the text once, as-is.
                                            if (meColon > 0) {
                                                val meName = displayText.substring(0, meColon).trim()
                                                val meAction = displayText.substring(meColon + 1).trimStart()
                                                pushStringAnnotation(tag = "SENDER_NAME", annotation = meName)
                                                // Whole /me line — name and action both — is
                                                // one consistent Red, not bold, so it reads as a
                                                // single plain action sentence rather than two shades.
                                                withStyle(SpanStyle(color = Red)) {
                                                    append(meName)
                                                }
                                                pop()
                                                // A space, not ": " — "migwith tumi kemon acho?" reads as
                                                // one action sentence, not "name: message" like a normal chat line.
                                                append(" ")
                                                withStyle(SpanStyle(color = Red)) {
                                                    appendWithEmotes(meAction)
                                                }
                                            } else {
                                                pushStringAnnotation(tag = "SENDER_NAME", annotation = username)
                                                withStyle(SpanStyle(color = Red)) {
                                                    append(displayText)
                                                }
                                                pop()
                                            }
                                            searchFrom = displayText.length
                                        } else if (displayText.startsWith("LowCard Bot:", ignoreCase = true)) {
                                            // "LowCard Bot" in green, the rest of the message
                                            // (join/draw/round/result text) in blue — LowCard's
                                            // own distinct look, separate from Luxury Bot's pink
                                            // sender name plus default-colored body.
                                            withStyle(SpanStyle(color = Color(0xFF1B8E3E), fontWeight = FontWeight.Bold)) {
                                                append("LowCard Bot")
                                            }
                                            val lowCardBody = displayText.substring("LowCard Bot".length)
                                            // "username: 10♥" (a draw) or "Bot draws - username: 10♥"
                                            // both end in exactly this shape — matching at the END
                                            // rather than anchoring to a specific prefix means both
                                            // message forms get the same inline card treatment
                                            // without needing two separate regexes.
                                            val cardMatch = ChatLowCardEndRegex.find(lowCardBody)
                                            if (cardMatch != null) {
                                                // The card is glued to the last word with a
                                                // no-break space, so it always sits at the END
                                                // of the text — if the line is full, the last
                                                // word moves down together with the card instead
                                                // of the card dropping alone onto its own line.
                                                withStyle(SpanStyle(color = MigLinkBlue)) {
                                                    append(lowCardBody.substring(0, cardMatch.range.first).trimEnd())
                                                    append("\u00A0")
                                                }
                                                val rank = cardMatch.groupValues[1]
                                                val suit = cardMatch.groupValues[2]
                                                val isRed = suit == "♥" || suit == "♦"
                                                val slot = "lowcard_${messageInlineContent.size}"
                                                messageInlineContent[slot] = InlineTextContent(
                                                    Placeholder(
                                                        width = 15.sp,
                                                        height = 20.sp,
                                                        placeholderVerticalAlign = PlaceholderVerticalAlign.TextCenter
                                                    )
                                                ) {
                                                    // Same flat-card look as the bet box (Draw
                                                    // button area) — solid color by suit, rank
                                                    // over suit, white text — so a card looks
                                                    // the same everywhere it appears, not just
                                                    // in the box.
                                                    Box(
                                                        modifier = Modifier
                                                            .fillMaxSize()
                                                            .clip(RoundedCornerShape(4.dp))
                                                            .background(if (isRed) Color(0xFFE24B4A) else Color(0xFF2C2C2A)),
                                                        contentAlignment = Alignment.Center
                                                    ) {
                                                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                                            Text(rank, color = White, fontSize = 8.sp, fontWeight = FontWeight.Bold, lineHeight = 9.sp)
                                                            Text(suit, color = White, fontSize = 7.sp, lineHeight = 8.sp)
                                                        }
                                                    }
                                                }
                                                appendInlineContent(slot, cardMatch.value)
                                            } else {
                                                withStyle(SpanStyle(color = MigLinkBlue)) {
                                                    append(lowCardBody)
                                                }
                                            }
                                            searchFrom = displayText.length
                                        } else if (displayText.startsWith("Teen Patti Bot:", ignoreCase = true) ||
                                            displayText.startsWith("MIG Royale Bot:", ignoreCase = true)
                                        ) {
                                            // 🎴 Teen Patti / 👑 MIG Royale: bot name in royal purple,
                                            // the rest in blue; [A♠]-style tokens become little
                                            // playing cards instead of text.
                                            val cardBotName = if (displayText.startsWith("MIG Royale Bot:", ignoreCase = true))
                                                "MIG Royale Bot" else "Teen Patti Bot"
                                            withStyle(SpanStyle(color = Color(0xFF7B1FA2), fontWeight = FontWeight.Bold)) {
                                                append(cardBotName)
                                            }
                                            val tpBody = displayText.substring(cardBotName.length)
                                            val tpCardRegex = ChatTpCardRegex
                                            var tpCursor = 0
                                            tpCardRegex.findAll(tpBody).forEach { match ->
                                                withStyle(SpanStyle(color = MigLinkBlue)) {
                                                    append(tpBody.substring(tpCursor, match.range.first))
                                                }
                                                val tpCard = match.groupValues[1] + match.groupValues[2]
                                                val slot = "tpcard_${messageInlineContent.size}"
                                                messageInlineContent[slot] = InlineTextContent(
                                                    Placeholder(
                                                        width = 15.sp,
                                                        height = 20.sp,
                                                        placeholderVerticalAlign = PlaceholderVerticalAlign.TextCenter
                                                    )
                                                ) {
                                                    TpCardFace(tpCard, 16.dp)
                                                }
                                                appendInlineContent(slot, match.value)
                                                tpCursor = match.range.last + 1
                                            }
                                            withStyle(SpanStyle(color = MigLinkBlue)) {
                                                append(tpBody.substring(tpCursor))
                                            }
                                            searchFrom = displayText.length
                                        } else if (displayText.startsWith("29 Bot:", ignoreCase = true)) {
                                            // 🃏 "29 Bot" in red, the whole message in blue.
                                            withStyle(SpanStyle(color = Color(0xFFE53935), fontWeight = FontWeight.Bold)) {
                                                append("29 Bot")
                                            }
                                            withStyle(SpanStyle(color = MigLinkBlue)) {
                                                append(displayText.substring("29 Bot".length))
                                            }
                                            searchFrom = displayText.length
                                        } else if (displayText.startsWith("Ludo Bot:", ignoreCase = true)) {
                                            // 🎲 "Ludo Bot" in pink, the whole message in blue.
                                            withStyle(SpanStyle(color = Color(0xFFE91E63), fontWeight = FontWeight.Bold)) {
                                                append("Ludo Bot")
                                            }
                                            withStyle(SpanStyle(color = MigLinkBlue)) {
                                                append(displayText.substring("Ludo Bot".length))
                                            }
                                            searchFrom = displayText.length
                                        } else if (displayText.startsWith("Cricket Bot:", ignoreCase = true)) {
                                            // 🏏 "Cricket Bot" in green, the rest in blue. {4} {6}
                                            // {OUT} {NOTOUT} {DRS} from the server become small
                                            // badges, like the reference bot's run circles.
                                            withStyle(SpanStyle(color = Color(0xFF1B8E3E), fontWeight = FontWeight.Bold)) {
                                                append("Cricket Bot")
                                            }
                                            val cricketBody = displayText.substring("Cricket Bot".length)
                                            val tokenRegex = ChatCricketTokenRegex
                                            var cursorPos = 0
                                            tokenRegex.findAll(cricketBody).forEach { match ->
                                                withStyle(SpanStyle(color = MigLinkBlue)) {
                                                    append(cricketBody.substring(cursorPos, match.range.first))
                                                }
                                                val token = match.groupValues[1]
                                                // ✨ stylish badges: SIX gold, FOUR blue, OUT red,
                                                // NOT OUT green, DRS navy, other runs a small ring.
                                                val badgeW = when (token) {
                                                    "6" -> 56.sp
                                                    "4" -> 64.sp
                                                    "OUT" -> 56.sp
                                                    "NOTOUT" -> 76.sp
                                                    "DRS" -> 92.sp
                                                    "DUCK" -> 68.sp
                                                    else -> 21.sp
                                                }
                                                val slot = "cricket_${messageInlineContent.size}"
                                                messageInlineContent[slot] = InlineTextContent(
                                                    Placeholder(
                                                        width = badgeW,
                                                        height = 23.sp,
                                                        placeholderVerticalAlign = PlaceholderVerticalAlign.TextCenter
                                                    )
                                                ) {
                                                    CricketScoreBadge(token)
                                                }
                                                appendInlineContent(slot, match.value)
                                                cursorPos = match.range.last + 1
                                            }
                                            withStyle(SpanStyle(color = MigLinkBlue)) {
                                                append(cricketBody.substring(cursorPos))
                                            }
                                            searchFrom = displayText.length
                                        } else if (roomEntryOrLeave) {
                                            // "{roomName}: " is always this orange — the same
                                            // color used for every room-authored broadcast
                                            // line (welcome message, "managed by",
                                            // announcements, etc: see the plain-sender
                                            // branch below). The "username [level] has
                                            // entered/left." part after it is plain black,
                                            // not green/red.
                                            val prefixEnd = displayText.indexOf(": ").let { if (it >= 0) it + 2 else 0 }
                                            withStyle(SpanStyle(color = Color(0xFFE6731E), fontWeight = FontWeight.Bold)) {
                                                append(displayText.substring(0, prefixEnd))
                                            }
                                            withStyle(SpanStyle(color = roomInkOnDark(Color.Black))) {
                                                // Swap any badge emoji here for its
                                                // migwith-uploaded custom image, when one
                                                // exists — same mechanism as the classic
                                                // emote images above (appendInlineContent).
                                                val suffix = displayText.substring(prefixEnd)
                                                var cursor = 0

                                                // The level-tier badge (always the very
                                                // first badge icon, right after "[level]")
                                                // is matched by the numeric level itself
                                                // rather than by its emoji character —
                                                // several tier icons (💎, 🛡️, 👑, ...)
                                                // reuse the same emoji as an unrelated
                                                // Color Shop badge, so scanning by
                                                // character alone couldn't tell a level
                                                // tier's picture apart from that shop
                                                // badge's picture below.
                                                val levelBracketMatch = ChatLevelBracketRegex.find(suffix)
                                                if (levelBracketMatch != null) {
                                                    val levelNum = levelBracketMatch.groupValues[1].toIntOrNull()
                                                    if (levelNum != null) {
                                                        val tier = badgeForLevel(levelNum)
                                                        var afterBracket = levelBracketMatch.range.last + 1
                                                        if (afterBracket < suffix.length && suffix[afterBracket] == ' ') {
                                                            afterBracket += 1
                                                        }
                                                        if (suffix.startsWith(tier.icon, afterBracket)) {
                                                            append(suffix.substring(cursor, afterBracket))
                                                            val levelImageUrl = levelBadgeImageUrls[tier.name]
                                                            if (levelImageUrl != null) {
                                                                val slot = "lvlbadge_${messageInlineContent.size}"
                                                                messageInlineContent[slot] = InlineTextContent(
                                                                    Placeholder(
                                                                        // 🔍 bigger (1.5 × the text) + a little gap on each side, so each badge reads clearly
                                                                        width = g3BoxW,
                                                                        height = g3BoxH,
                                                                        placeholderVerticalAlign = PlaceholderVerticalAlign.TextCenter
                                                                    )
                                                                ) {
                                                                    // If the uploaded picture can't load, show the
                                                                    // emoji instead of an empty gap.
                                                                    InlineBadgeImage(levelImageUrl, tier.icon, tier.name)
                                                                }
                                                                appendInlineContent(slot, tier.icon)
                                                            } else {
                                                                // no picture: the emoji in the same box, so every badge is one size
                                                                val slot = "lvlbadge_${messageInlineContent.size}"
                                                                messageInlineContent[slot] = InlineTextContent(
                                                                    Placeholder(
                                                                        width = g3BoxW,
                                                                        height = g3BoxH,
                                                                        placeholderVerticalAlign = PlaceholderVerticalAlign.TextCenter
                                                                    )
                                                                ) { BadgeEmojiFallback(tier.icon) }
                                                                appendInlineContent(slot, tier.icon)
                                                            }
                                                            cursor = afterBracket + tier.icon.length
                                                        }
                                                    }
                                                }

                                                // ⚽ Supporter Colours: the team badge just before
                                                // "has entered." / "has left."
                                                val entryTeam = RoomProfileCache.supporters[
                                                    suffix.substringBefore(" ").trim().lowercase(Locale.getDefault())
                                                ]
                                                val teamAt = if (entryTeam != null) suffix.lastIndexOf(" has ") else -1
                                                while (cursor < suffix.length) {
                                                    if (entryTeam != null && cursor == teamAt) {
                                                        append(" ")
                                                        val slot = "supporter_${messageInlineContent.size}"
                                                        messageInlineContent[slot] = InlineTextContent(
                                                            // as big as the other badges on this line
                                                            Placeholder(
                                                                width = g3BoxW,
                                                                height = g3BoxH,
                                                                placeholderVerticalAlign = PlaceholderVerticalAlign.TextCenter
                                                            )
                                                        ) { SupporterJersey(entryTeam) }
                                                        appendInlineContent(slot, SUPPORTER_MARKS[entryTeam.id] ?: entryTeam.short)
                                                        withStyle(
                                                            SpanStyle(
                                                                color = roomInkOnDark(Color(entryTeam.text)),
                                                                fontWeight = FontWeight.Black,
                                                                fontSize = androidx.compose.ui.unit.TextUnit(0.7f, androidx.compose.ui.unit.TextUnitType.Em)
                                                            )
                                                        ) { append(SUPPORTER_MARKS[entryTeam.id] ?: entryTeam.short) }
                                                    }
                                                    val emojiMatch = BADGE_EMOJI_TO_ROLE_KEY.keys
                                                        .firstOrNull { emoji -> suffix.startsWith(emoji, cursor) }
                                                    val roleKey = emojiMatch?.let { BADGE_EMOJI_TO_ROLE_KEY[it] }
                                                    val imageUrl = roleKey?.let { badgeImageUrls[it] }
                                                    if (emojiMatch != null) {
                                                        val slot = "badge_${messageInlineContent.size}"
                                                        messageInlineContent[slot] = InlineTextContent(
                                                            Placeholder(
                                                                // 🔍 bigger (1.5 × the text) + a little gap on each side, so each badge reads clearly
                                                                width = g3BoxW,
                                                                height = g3BoxH,
                                                                placeholderVerticalAlign = PlaceholderVerticalAlign.TextCenter
                                                            )
                                                        ) {
                                                            // no picture uploaded: the emoji in the same box (one size for all)
                                                            if (imageUrl != null) InlineBadgeImage(imageUrl, emojiMatch, roleKey ?: "")
                                                            else BadgeEmojiFallback(emojiMatch)
                                                        }
                                                        appendInlineContent(slot, emojiMatch)
                                                        cursor += emojiMatch.length
                                                    } else {
                                                        append(suffix[cursor])
                                                        cursor += 1
                                                    }
                                                }
                                            }
                                            searchFrom = displayText.length
                                        } else if (msgFirstWord.isNotBlank() && !text.startsWith("👻")) {
                                            // Every user — regardless of role — sees their own
                                            // message without their own ID. Other users' IDs
                                            // are shown in their role color.
                                            // 📟 Classic style shows your own name too ("legend: hi").
                                            if (alignAsOwnMessage) {
                                                // Own message: hide own ID for everyone, any role —
                                                // except miglife, who sees their own rainbow ID too.
                                                if (SpecialColorUsers.has(msgFirstWord.trimEnd(':')) && msgColon > 0) {
                                                    appendMiglifeRainbow(displayText.substring(0, msgColon), miglifeRainbowShift.value, SpecialColorUsers.styleOf(msgFirstWord.trimEnd(':')))
                                                    append(": ")
                                                }
                                                // my own text sits on the dark bubble: white, not navy
                                                withStyle(SpanStyle(color = if (AppAppearance.palette.dark) AppAppearance.palette.ink else Color.Black)) {
                                                    appendWithEmotes(displayText.substring(msgColon + 1).trimStart())
                                                }
                                            } else {
                                                val nameEnd = if (msgColon > 0) msgColon else text.indexOf(" ").let { if (it < 0) text.length else it }
                                                // The room itself posting a broadcast line
                                                // (welcome message, "managed by", "Currently
                                                // in this room", announcements) always shows
                                                // its name in this orange, regardless of any
                                                // role color a same-named account might have.
                                                val isRoomBroadcast = msgFirstWord.equals(roomName, ignoreCase = true)
                                                // Tagging the name span lets a tap on it be
                                                // told apart from a tap on the message body,
                                                // which still opens the reply composer.
                                                pushStringAnnotation(
                                                    tag = "SENDER_NAME",
                                                    annotation = displayText.substring(0, nameEnd).trim().trimEnd(':').trim()
                                                )
                                                if (!isRoomBroadcast && SpecialColorUsers.has(msgFirstWord.trimEnd(':'))) {
                                                    // 🌈 miglife: every letter its own colour, the colours move.
                                                    appendMiglifeRainbow(displayText.substring(0, nameEnd), miglifeRainbowShift.value, SpecialColorUsers.styleOf(msgFirstWord.trimEnd(':')))
                                                } else {
                                                    withStyle(
                                                        SpanStyle(
                                                            color = if (isRoomBroadcast) Color(0xFFE6731E) else roomInkOnDark(senderRoleColor),
                                                            fontWeight = FontWeight.Bold,
                                                            // 🛡 Admin yellow was hard to read on the light bubble: keep the
                                                            // yellow, give it a dark-gold edge so the name stands out
                                                            // (no dark edge any more: plain amber, like the web — miglife picked "Y1")
                                                            shadow = null
                                                        )
                                                    ) {
                                                        append(displayText.substring(0, nameEnd))
                                                    }
                                                }
                                                pop()
                                                if (nameEnd < displayText.length) {
                                                    appendWithEmotes(displayText.substring(nameEnd))
                                                }
                                            }
                                            searchFrom = displayText.length
                                        }

                                        while (searchFrom < displayText.length) {
                                            val botIndex = displayText.indexOf(botLabel, searchFrom, ignoreCase = true)
                                            if (botIndex < 0) {
                                                appendWithEmotes(displayText.substring(searchFrom))
                                                break
                                            }
                                            // Only "Luxury Bot:" (the sender-name prefix, WITH the
                                            // colon) gets colored — a bare "Luxury Bot" elsewhere in
                                            // the same message (e.g. "...Luxury Bot is OPEN!...")
                                            // stays normal, same rule as LuxuryBotStyledText above.
                                            val isPrefixWithColon = displayText.getOrNull(botIndex + botLabel.length) == ':'
                                            appendWithEmotes(displayText.substring(searchFrom, botIndex))
                                            if (isPrefixWithColon) {
                                                withStyle(SpanStyle(color = Color(0xFFE91E63), fontWeight = FontWeight.Bold)) {
                                                    append(displayText.substring(botIndex, botIndex + botLabel.length))
                                                }
                                            } else {
                                                append(displayText.substring(botIndex, botIndex + botLabel.length))
                                            }
                                            searchFrom = botIndex + botLabel.length
                                        }

                                        // TIME is no longer appended here — it's added
                                        // outside this builder now, always trailing at
                                        // the end of the whole body (see displayedText
                                        // below).
                                    } // end normal-chat rendering branch
                                }

                                Column(
                                    modifier = Modifier.padding(7.dp)
                                ) {
                                    val bubbleImageUrl = chatMessageImageUrls.getOrNull(index)
                                    val bubbleAudioUrl = chatMessageAudioUrls.getOrNull(index)

                                    val messageId = chatMessageIds.getOrNull(index).orEmpty()
                                    val reactionsForMessage = chatMessageReactions.getOrNull(index) ?: emptyMap()

                                    // Reaction chips and the picker sit ABOVE the message
                                    // body. Below the body they were separated from the
                                    // text by the image/voice bubble on media messages,
                                    // and they pushed the timestamp down on every new
                                    // reaction, which made the feed jump while reading.
                                    // ✨ Long-press menu — a floating card ABOVE the message (it
                                    // no longer pushes the chat down): a row of big reaction
                                    // emojis that pop in one by one, and under it a 📋 Copy
                                    // button. Tap outside or press Back to close. Press and
                                    // drag across the emojis without lifting to pick one.
                                    if (reactionPickerForIndex == index) {
                                        val emojiList = QuickReactions
                                        // 🧠 Smart close (like the web): left open without a choice it
                                        // closes by itself after 6 s untouched (a touch on it starts
                                        // the count again), and it closes if the chat list moved so
                                        // this spot now holds another message.
                                        var pickerTouch by remember(reactionPickerForIndex) { mutableIntStateOf(0) }
                                        val pickerOpenedFor = remember(reactionPickerForIndex) { messageId }
                                        LaunchedEffect(reactionPickerForIndex, pickerTouch) {
                                            delay(6000L)
                                            if (reactionPickerForIndex == index) reactionPickerForIndex = null
                                        }
                                        LaunchedEffect(messageId) {
                                            if (messageId != pickerOpenedFor) reactionPickerForIndex = null
                                        }
                                        // ＋ opens 32 more reactions above the pill (like WhatsApp)
                                        var showMoreReactions by remember(reactionPickerForIndex) { mutableStateOf(false) }
                                        var hoveredEmoji by remember(reactionPickerForIndex) {
                                            mutableStateOf<String?>(null)
                                        }
                                        var rowWidthPx by remember(reactionPickerForIndex) { mutableFloatStateOf(0f) }
                                        fun emojiAtX(x: Float): String? {
                                            if (rowWidthPx <= 0f) return null
                                            val slot = (x / (rowWidthPx / emojiList.size))
                                                .toInt()
                                                .coerceIn(0, emojiList.lastIndex)
                                            return emojiList[slot].first
                                        }
                                        val menuContext = LocalContext.current
                                        val longPressClipboard = androidx.compose.ui.platform.LocalClipboardManager.current
                                        val menuOnRight = alignAsOwnMessage
                                        val menuGapPx = with(androidx.compose.ui.platform.LocalDensity.current) { 8.dp.roundToPx() }
                                        val menuPosition = remember(menuOnRight, menuGapPx) {
                                            object : androidx.compose.ui.window.PopupPositionProvider {
                                                override fun calculatePosition(
                                                    anchorBounds: androidx.compose.ui.unit.IntRect,
                                                    windowSize: androidx.compose.ui.unit.IntSize,
                                                    layoutDirection: androidx.compose.ui.unit.LayoutDirection,
                                                    popupContentSize: androidx.compose.ui.unit.IntSize
                                                ): IntOffset {
                                                    val maxX = (windowSize.width - popupContentSize.width - menuGapPx).coerceAtLeast(0)
                                                    val wantX = if (menuOnRight) anchorBounds.right - popupContentSize.width else anchorBounds.left
                                                    val x = wantX.coerceIn(minOf(menuGapPx, maxX), maxX)
                                                    // Above the message; if there's no room at the top, just below it.
                                                    val above = anchorBounds.top - popupContentSize.height - menuGapPx
                                                    val y = if (above >= menuGapPx * 6) above else anchorBounds.bottom + menuGapPx
                                                    return IntOffset(x, y)
                                                }
                                            }
                                        }
                                        // 🌙 Dark pill (miglife picked demo D): deep navy in every theme,
                                        // so the emojis and buttons stand out over any chat background.
                                        // 🎨 R2-A (miglife 2026-11): the miGlife blue-green (same as the top bar),
                                        // with solid white round keys so 📋 🌐 🚩 show clearly
                                        val menuCardBrush = Brush.horizontalGradient(listOf(Color(0xFF14B8A6), Color(0xFF2563EB)))
                                        val menuBorderColor = Color.White.copy(alpha = 0.28f)
                                        // name of the button held down (📋 / 🌐 / 🚩), shown above the pill
                                        var actionHint by remember(reactionPickerForIndex) { mutableStateOf<String?>(null) }
                                        androidx.compose.ui.window.Popup(
                                            popupPositionProvider = menuPosition,
                                            onDismissRequest = { reactionPickerForIndex = null },
                                            properties = androidx.compose.ui.window.PopupProperties(focusable = true)
                                        ) {
                                            // Whole menu fades + grows in.
                                            val menuAppear = remember { Animatable(0f) }
                                            LaunchedEffect(Unit) {
                                                menuAppear.animateTo(1f, spring(dampingRatio = 0.62f, stiffness = 520f))
                                            }
                                            Column(
                                                horizontalAlignment = if (menuOnRight) Alignment.End else Alignment.Start,
                                                modifier = Modifier
                                                    // any touch on the menu → the 6 s count starts again
                                                    .pointerInput(Unit) {
                                                        awaitPointerEventScope {
                                                            while (true) {
                                                                awaitPointerEvent(androidx.compose.ui.input.pointer.PointerEventPass.Initial)
                                                                pickerTouch++
                                                            }
                                                        }
                                                    }
                                                    .graphicsLayer {
                                                    val v = menuAppear.value
                                                    alpha = v.coerceIn(0f, 1f)
                                                    scaleX = 0.85f + 0.15f * v
                                                    scaleY = 0.85f + 0.15f * v
                                                    transformOrigin = androidx.compose.ui.graphics.TransformOrigin(if (menuOnRight) 1f else 0f, 1f)
                                                }
                                            ) {
                                                // Name bubble over the emoji under the finger (or the button held).
                                                Box(Modifier.height(30.dp), contentAlignment = Alignment.BottomCenter) {
                                                    (hoveredEmoji?.let { he -> emojiList.first { it.first == he }.second } ?: actionHint)?.let { label ->
                                                        Text(
                                                            label,
                                                            color = White,
                                                            fontSize = 12.sp,
                                                            fontWeight = FontWeight.Bold,
                                                            modifier = Modifier
                                                                .padding(bottom = 4.dp)
                                                                .background(Color(0xE61A1A2E), RoundedCornerShape(10.dp))
                                                                .padding(horizontal = 10.dp, vertical = 4.dp)
                                                        )
                                                    }
                                                }
                                                if (showMoreReactions) {
                                                    Column(
                                                        Modifier
                                                            .padding(bottom = 4.dp)
                                                            .clip(RoundedCornerShape(18.dp))
                                                            .background(menuCardBrush)
                                                            .border(1.dp, menuBorderColor, RoundedCornerShape(18.dp))
                                                            .padding(6.dp),
                                                        verticalArrangement = Arrangement.spacedBy(2.dp)
                                                    ) {
                                                        MoreReactions.chunked(8).forEach { row ->
                                                            Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                                                                row.forEach { emoji ->
                                                                    val mineToo = currentUid != null && reactionsForMessage[emoji]?.contains(currentUid) == true
                                                                    Box(
                                                                        Modifier.size(30.dp).clip(CircleShape)
                                                                            .background(if (mineToo) Color.White.copy(alpha = 0.16f) else Color.Transparent)
                                                                            .clickable {
                                                                                setReaction(messageId, emoji, reactionsForMessage)
                                                                                reactionPickerForIndex = null
                                                                            },
                                                                        contentAlignment = Alignment.Center
                                                                    ) { Text(emoji, fontSize = 19.sp) }
                                                                }
                                                            }
                                                        }
                                                    }
                                                }
                                                // 🎛 ONE dark pill: the reaction emojis, a thin line, then small
                                                // round buttons with a soft tint — 📋 Copy (blue), 🌐 Translate
                                                // (green), 🚩 Report (red). Hold one to see its name.
                                                val plainBody = if (messageBody.startsWith("↩ ") && messageBody.contains("\n"))
                                                    messageBody.substringAfter("\n") else messageBody
                                                val showCopy = messageBody.isNotBlank()
                                                val showTranslate = showCopy && messageId.isNotBlank() && plainBody.any { it.isLetter() }
                                                val showReport = !isOwnMessage && !isRoomAuthoredLine && messageId.isNotBlank() && msgSenderName.isNotBlank()
                                                Row(
                                                    modifier = Modifier
                                                        .shadow(14.dp, RoundedCornerShape(30.dp), clip = false,
                                                            ambientColor = Color(0xFF2563EB), spotColor = Color(0xFF2563EB))
                                                        .clip(RoundedCornerShape(30.dp))
                                                        .background(menuCardBrush)
                                                        .border(1.dp, menuBorderColor, RoundedCornerShape(30.dp))
                                                        .padding(horizontal = 5.dp, vertical = 3.dp),
                                                    verticalAlignment = Alignment.CenterVertically
                                                ) {
                                                Row(
                                                    modifier = Modifier
                                                        .onSizeChanged { rowWidthPx = it.width.toFloat() }
                                                        .pointerInput(reactionPickerForIndex) {
                                                            detectDragGestures(
                                                                onDragStart = { offset -> hoveredEmoji = emojiAtX(offset.x) },
                                                                onDrag = { change, _ -> hoveredEmoji = emojiAtX(change.position.x) },
                                                                onDragEnd = {
                                                                    hoveredEmoji?.let { setReaction(messageId, it, reactionsForMessage) }
                                                                    hoveredEmoji = null
                                                                    reactionPickerForIndex = null
                                                                },
                                                                onDragCancel = { hoveredEmoji = null }
                                                            )
                                                        },
                                                    horizontalArrangement = Arrangement.spacedBy(1.dp),
                                                    verticalAlignment = Alignment.CenterVertically
                                                ) {
                                                    emojiList.forEachIndexed { i, (emoji, _) ->
                                                        val reactedByMe = currentUid != null &&
                                                                reactionsForMessage[emoji]?.contains(currentUid) == true
                                                        // Each emoji pops in a moment after the one before it.
                                                        val pop = remember { Animatable(0f) }
                                                        LaunchedEffect(Unit) {
                                                            delay(40L * i)
                                                            pop.animateTo(1f, spring(dampingRatio = 0.45f, stiffness = 600f))
                                                        }
                                                        val hovered = hoveredEmoji == emoji
                                                        val grow by animateFloatAsState(
                                                            targetValue = if (hovered) 1.45f else 1f,
                                                            animationSpec = spring(dampingRatio = 0.5f, stiffness = 700f),
                                                            label = "emojiGrow"
                                                        )
                                                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                                            Box(
                                                                modifier = Modifier
                                                                    .size(28.dp)
                                                                    .graphicsLayer {
                                                                        val sc = pop.value * grow
                                                                        scaleX = sc
                                                                        scaleY = sc
                                                                        translationY = -(grow - 1f) * 22.dp.toPx()
                                                                    }
                                                                    .clip(CircleShape)
                                                                    .background(if (reactedByMe) Color.White.copy(alpha = 0.16f) else Color.Transparent)
                                                                    .clickable {
                                                                        setReaction(messageId, emoji, reactionsForMessage)
                                                                        reactionPickerForIndex = null
                                                                    },
                                                                contentAlignment = Alignment.Center
                                                            ) {
                                                                Text(emoji, fontSize = 18.sp)
                                                            }
                                                            // Small dot under the reaction you already gave.
                                                            Box(
                                                                Modifier
                                                                    .size(4.dp)
                                                                    .clip(CircleShape)
                                                                    .background(if (reactedByMe) Color(0xFF7FB2FF) else Color.Transparent)
                                                            )
                                                        }
                                                    }
                                                }
                                                // ＋ more reactions
                                                Box(
                                                    Modifier
                                                        .padding(start = 2.dp)
                                                        .size(28.dp)
                                                        .clip(CircleShape)
                                                        .background(if (showMoreReactions) Color(0xFFDCE8FF) else Color.White)
                                                        .clickable { showMoreReactions = !showMoreReactions },
                                                    contentAlignment = Alignment.Center
                                                ) {
                                                    Text(if (showMoreReactions) "×" else "+", color = Color(0xFF2563EB), fontSize = 17.sp, fontWeight = FontWeight.Black)
                                                }
                                                if (showCopy || showReport || canSwipeReply) {
                                                    Box(
                                                        Modifier
                                                            .padding(horizontal = 5.dp)
                                                            .width(1.dp)
                                                            .height(20.dp)
                                                            .background(Color.White.copy(alpha = 0.45f))
                                                    )
                                                    val hint: (String?) -> Unit = { actionHint = it }
                                                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                                                        // ↩ Reply is back in the long-press menu, first (a gold pill)
                                                        if (canSwipeReply) LongPressReplyPill(hint) {
                                                            reactionPickerForIndex = null
                                                            startReplyHere()
                                                        }
                                                        if (showCopy) LongPressRoundButton("📋", Color(0xFF5AA2FF), "Copy text", hint) {
                                                            longPressClipboard.setText(androidx.compose.ui.text.AnnotatedString(plainBody))
                                                            reactionPickerForIndex = null
                                                            // Android 13+ shows its own "Copied" note.
                                                            if (android.os.Build.VERSION.SDK_INT < 33) {
                                                                Toast.makeText(menuContext, "✓ Copied", Toast.LENGTH_SHORT).show()
                                                            }
                                                        }
                                                        // 🌐 the translation shows under the message
                                                        if (showTranslate) LongPressRoundButton("🌐", Color(0xFF4CD38A), "Translate", hint) {
                                                            reactionPickerForIndex = null
                                                            requestRoomTranslation(messageId, plainBody)
                                                        }
                                                        // 🚩 report someone else's line (Google Play: users can report content)
                                                        if (showReport) LongPressRoundButton("🚩", Color(0xFFFF7A7A), "Report", hint) {
                                                            reactionPickerForIndex = null
                                                            MaReport.open(
                                                                MaReportTarget(
                                                                    kind = "room_message",
                                                                    targetUsername = msgSenderName,
                                                                    roomId = roomName,
                                                                    messageId = messageId,
                                                                    preview = plainBody.take(200)
                                                                )
                                                            )
                                                        }
                                                    }
                                                }
                                                }
                                            }
                                        }
                                    }


                                    // One annotated string is used for both rendering and
                                    // hit-testing, so the tap target can never drift away
                                    // from what is actually on screen.
                                    // (🛡 mig33-style moderation lines keep their "Room : …" styling)
                                    val bodyOnly = if (messageColor != null && messageType != "moderation") {
                                        // Moderation-coloured messages bypass the styled
                                        // builder entirely — just the plain text, same
                                        // as everyone else's body-only content now.
                                        buildAnnotatedString { append(text) }
                                    } else {
                                        styledText
                                    }

                                    // BUG FIX (visible "shaking" text): this used to
                                    // guess "single line" first, render bodyOnly
                                    // ALONE (no time) to test that guess, then — the
                                    // instant the real layout disagreed — swap to a
                                    // COMPLETELY DIFFERENT string (body + appended
                                    // time) and re-render. Because the string being
                                    // measured was itself picked FROM the guess it
                                    // was supposed to verify, this was a
                                    // self-referential loop: whenever a message's
                                    // body alone happened to fit one line but body+
                                    // time did not (a very common width right at the
                                    // wrap boundary), the two renders kept
                                    // disagreeing with each other every time the
                                    // list recomposed (e.g. on every new incoming
                                    // chat message), which is exactly the flicker
                                    // reported as the on-screen text "shaking."
                                    // Always measuring and rendering the SAME fixed
                                    // string — body with the time already appended —
                                    // removes the self-reference entirely: there is
                                    // only one possible layout for a given message,
                                    // so there is nothing left to flip between.
                                    val timeStyle = SpanStyle(
                                        color = Color(0xFF8A8A8A),
                                        fontSize = 9.sp,
                                        fontWeight = FontWeight.Normal
                                    )
                                    val displayedTextWithTrailingTime = remember(bodyOnly, timeLabel) {
                                        // 📢 announcement cards show no time, like the reference app
                                        if (isAnnouncementLine) bodyOnly
                                        else buildAnnotatedString {
                                            append(bodyOnly)
                                            // ⏱ the time inside LRI … PDI (left-to-right isolate): after an
                                            // Arabic / Urdu message it stays "2:36 PM" in one piece at the
                                            // end, instead of "2:36" before the text and "PM" after it
                                            withStyle(timeStyle) { append("   \u2066$timeLabel\u2069") }
                                        }
                                    }
                                    // TIME POSITION (room chat):
                                    //  • Other people's messages (LEFT side): time always at the END.
                                    //  • Own messages (RIGHT side): one line -> time on the LEFT of
                                    //    the text; 2+ lines -> time at the END.
                                    // "One line" is decided ONLY from the plain body (never from the
                                    // version that is finally drawn) and the available width, so the
                                    // answer cannot flip back and forth — the old "shaking" bug.
                                    val ownTimeRule = alignAsOwnMessage &&
                                            !isGiftCommand && !isSocialCommand && !isMeCommand

                                    // FIX (photo / voice showed no sender): a media message
                                    // drew only the picture or the player, so nobody could
                                    // tell who shared it. Other people's photos and voice
                                    // notes now show the sender's name on top, in the same
                                    // role colour as their text messages (own messages hide
                                    // the own name, same as text). Tapping it adds @name.
                                    val mediaSenderLabel: @Composable () -> Unit = {
                                        if (!isOwnMessage && msgColon > 0 && msgSenderName.isNotBlank()) {
                                            val mediaKey = msgSenderName.lowercase(Locale.getDefault())
                                            val mediaRole = roomUserRoles[mediaKey].orEmpty()
                                            val mediaNameColor = when {
                                                luckyPinkAt(mediaKey, index) -> luckyColorFor(mediaKey)
                                                isMainFounderName(msgSenderName) ||
                                                        mediaRole in setOf("owner", "ceo", "executive", "executive_board") ->
                                                    roomUserShopColors[mediaKey] ?: roomRoleColor("user")
                                                mediaRole in setOf("admin", "administrator", "superadmin", "staff", "mentor", "merchant", "country_representative", "countryrep", "country_rep") ->
                                                    roomRoleColor(mediaRole)
                                                else -> roomUserShopColors[mediaKey] ?: roomRoleColor(mediaRole)
                                            }
                                            Text(
                                                // "asha:" — with the colon, like the web
                                                text = "$msgSenderName:",
                                                color = mediaNameColor,
                                                fontSize = 15.sp,
                                                fontWeight = FontWeight.Bold,
                                                modifier = Modifier
                                                    .padding(start = 2.dp, bottom = 4.dp)
                                                    .clickable {
                                                        // the plain ID (no "@", so it's not a mention)
                                                        val mention = msgSenderName
                                                        if (!message.split(" ").any { it.equals(mention, true) }) {
                                                            message = if (message.isBlank()) "$mention " else "${message.trimEnd()} $mention "
                                                        }
                                                    }
                                            )
                                        }
                                    }

                                    when {
                                        // Image: tap opens fullscreen, long-press opens
                                        // the reaction picker, left-to-right swipe
                                        // opens reply — same three gestures as text.
                                        // 🎨 Sticker: big, no frame; long-press = reactions.
                                        bubbleImageUrl != null && messageType == "sticker" -> {
                                            mediaSenderLabel()
                                            ChatStickerImage(
                                                url = bubbleImageUrl,
                                                modifier = Modifier.pointerInput(bubbleImageUrl) {
                                                    detectTapGestures(
                                                        onDoubleTap = { if (canSwipeReply) startReplyHere() },
                                                        onLongPress = {
                                                            if (isReactable) {
                                                                reactionPickerForIndex =
                                                                    if (reactionPickerForIndex == index) null else index
                                                            }
                                                        }
                                                    )
                                                }
                                            )
                                        }
                                        bubbleImageUrl != null -> {
                                            mediaSenderLabel()
                                            Box {
                                                ChatImageBubble(
                                                    url = bubbleImageUrl,
                                                    large = true,
                                                    onClick = { viewingImageUrl = bubbleImageUrl },
                                                    onLongClick = {
                                                        if (isReactable) {
                                                            reactionPickerForIndex =
                                                                if (reactionPickerForIndex == index) null else index
                                                        }
                                                    }
                                                )
                                            }
                                            // ✍️ the words sent with the photo
                                            chatCaptions[messageId]?.let { cap ->
                                                Text(cap, color = MigInk, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp).widthIn(max = 260.dp))
                                            }
                                        }
                                        // Voice: long-press opens the reaction / reply menu.
                                        // ACCEPTED RISK: the play/pause button is its
                                        // own nested .clickable deep inside
                                        // ChatVoiceBubble; this outer gesture detector
                                        // may intercept the down-press before that
                                        // inner button sees it. If playback stops
                                        // working after this, that's the first place
                                        // to look.
                                        bubbleAudioUrl != null -> {
                                            mediaSenderLabel()
                                            Box(
                                                modifier = Modifier
                                                    .pointerInput(bubbleAudioUrl) {
                                                        detectTapGestures(
                                                            onDoubleTap = { if (canSwipeReply) startReplyHere() },
                                                            onLongPress = {
                                                                if (isReactable) {
                                                                    reactionPickerForIndex =
                                                                        if (reactionPickerForIndex == index) null else index
                                                                }
                                                            }
                                                        )
                                                    }

                                            ) {
                                                ChatVoiceBubble(bubbleAudioUrl)
                                            }
                                        }
                                        // SelectionContainer (native text copy/select) is
                                        // removed for now — it competed with the
                                        // reaction long-press below. Reply now opens on
                                        // a left-to-right SWIPE instead of a plain tap
                                        // (see the second pointerInput below), since a
                                        // tap alone was opening reply mode too easily.
                                        else -> {
                                            // Plain holder (not state): the latest text layout per shown text,
                                            // read by the own-message layout below in the same measure pass.
                                            val ownTextLayouts = remember(index) { mutableMapOf<String, androidx.compose.ui.text.TextLayoutResult>() }
                                            var messageTextLayout by remember(index, bodyOnly) {
                                                mutableStateOf<androidx.compose.ui.text.TextLayoutResult?>(null)
                                            }
                                            // 🎁 gift / Gift Shower lines: shrink the font a little (down to
                                            // 4 sp smaller) until the line fits on ONE line instead of
                                            // breaking in two. If even that is still more than one line (a
                                            // long Gift Shower), it goes back to the normal size.
                                            // Kick / ban / lock … lines no longer do: they are at the chat's
                                            // own size like every other line (miglife: "why two font sizes?"
                                            // — 🔓 unlocked shrank, 🔒 locked did not). Same as the web.
                                            val isModerationLine = isGiftCommand
                                            // The size is worked out ONCE, measured off-screen in one go,
                                            // and remembered for this line (not stepped down frame by
                                            // frame, which made the lines jump big-small-big whenever a
                                            // new message came in).
                                            val oneLineKey = "${AppAppearance.chatTextSp}|$text"
                                            val oneLineMeasurer = androidx.compose.ui.text.rememberTextMeasurer()
                                            var moderationFitSp by remember(oneLineKey) {
                                                mutableStateOf(OneLineFitCache[oneLineKey] ?: AppAppearance.chatTextSp.toFloat())
                                            }
                                            var moderationFitDone by remember(oneLineKey) {
                                                mutableStateOf(OneLineFitCache.containsKey(oneLineKey))
                                            }
                                            // 🎁 a single gift line grows to fill the whole chat width
                                            // (off: a single gift line now keeps its normal size, centred — like the reference)
                                            val isGiftFillLine = false
                                            var giftFitWidth by remember(oneLineKey) {
                                                mutableStateOf(OneLineFitWidthCache[oneLineKey] ?: -1)
                                            }
                                            val messageBodyFor: @Composable (androidx.compose.ui.text.AnnotatedString) -> Unit = { plainShownText ->
                                                // 🔗 links: blue + underlined + tappable (see RoomLinks.kt)
                                                val darkNow = AppAppearance.palette.dark
                                                val shownText = remember(plainShownText, darkNow) { linkifyRoomText(MigTextStyle.apply(plainShownText)).darkSafeColors() }   // ✍️ **bold** __italic__ {{colour|…}}
                                                val ytLink = remember(plainShownText) { firstYouTubeLink(plainShownText.text) }
                                                Column {
                                                androidx.compose.foundation.text.BasicText(
                                                    // 🎰 Luxury Bet result: the 6-icon line (👑👑👸👸🐼🐼) is drawn bigger.
                                                    // 🖼️ Luxury Bet bot lines: character emoji → their picture cards
                                                    text = run {
                                                        val lbText = if (text.contains("🎰 Luxury Bet")) withLuxuryBetArt(shownText, messageInlineContent) else shownText
                                                        if (text.contains("🎰 Luxury Bet: Result") || text.contains("🎰 Luxury Bet: Rolling Dice")) enlargeLuxuryBetIconLine(lbText) else lbText
                                                    },
                                                    inlineContent = messageInlineContent,
                                                    onTextLayout = { layout ->
                                                        messageTextLayout = layout
                                                        ownTextLayouts[layout.layoutInput.text.text] = layout
                                                        val fitConstraints = layout.layoutInput.constraints
                                                        if (isGiftFillLine) {
                                                            // Worked out for the REAL chat width: again whenever the width
                                                            // changes (the first layout can come before the real width,
                                                            // which left the gift line at the normal size).
                                                            val w = fitConstraints.maxWidth
                                                            if (fitConstraints.hasBoundedWidth && w > 0 && w != giftFitWidth) {
                                                                val base = AppAppearance.chatTextSp.toFloat()
                                                                val fitted = giftFillSp(oneLineMeasurer, layout, base) ?: base
                                                                OneLineFitCache[oneLineKey] = fitted
                                                                OneLineFitWidthCache[oneLineKey] = w
                                                                giftFitWidth = w
                                                                moderationFitDone = true
                                                                moderationFitSp = fitted
                                                            }
                                                        } else if (isModerationLine && !moderationFitDone) {
                                                            moderationFitDone = true
                                                            val base = AppAppearance.chatTextSp.toFloat()
                                                            val fitted = if (layout.lineCount <= 1) base
                                                                else oneLineFitSp(oneLineMeasurer, layout, base, isGiftCommand) ?: base
                                                            OneLineFitCache[oneLineKey] = fitted
                                                            moderationFitSp = fitted
                                                        }
                                                    },
                                                    modifier = Modifier
                                                        .pointerInput(shownText.text) {   // text only: the rainbow-name colours change every frame and must not restart the long-press
                                                            detectTapGestures(
                                                                onTap = { tapOffset ->
                                                                    val layout = messageTextLayout
                                                                    val charIndex = layout?.getOffsetForPosition(tapOffset)
                                                                    val tappedLink = charIndex?.let { position ->
                                                                        shownText.getStringAnnotations(ROOM_LINK_TAG, position, position).firstOrNull()?.item
                                                                    }
                                                                    if (tappedLink != null) {
                                                                        roomPendingLink = tappedLink
                                                                        return@detectTapGestures
                                                                    }
                                                                    // 👤 "@name" → that person's profile
                                                                    val tappedMention = charIndex?.let { position ->
                                                                        shownText.getStringAnnotations("MENTION", position, position).firstOrNull()?.item
                                                                    }
                                                                    if (!tappedMention.isNullOrBlank()) {
                                                                        viewingParticipant = tappedMention
                                                                        return@detectTapGestures
                                                                    }
                                                                    // Missed the exact letters? A tap anywhere on a
                                                                    // message that holds ONE link (and not on the
                                                                    // sender's name) still opens it.
                                                                    val onName = charIndex != null && shownText.getStringAnnotations(
                                                                        "SENDER_NAME", charIndex, charIndex
                                                                    ).isNotEmpty()
                                                                    val allLinks = shownText.getStringAnnotations(ROOM_LINK_TAG, 0, shownText.length)
                                                                    if (!onName && allLinks.size == 1) {
                                                                        roomPendingLink = allLinks.first().item
                                                                        return@detectTapGestures
                                                                    }
                                                                    val tappedName = charIndex?.let { position ->
                                                                        shownText.getStringAnnotations(
                                                                            tag = "SENDER_NAME",
                                                                            start = position,
                                                                            end = position
                                                                        ).firstOrNull()?.item
                                                                    }

                                                                    if (!tappedName.isNullOrBlank()) {
                                                                        // The plain ID goes in the box —
                                                                        // no "@", so it's not a mention.
                                                                        val mention = tappedName
                                                                        // Tapping the same name twice
                                                                        // should not stack duplicates
                                                                        // into the box.
                                                                        if (!message.split(" ").any { it.equals(mention, true) }) {
                                                                            message = if (message.isBlank()) {
                                                                                "$mention "
                                                                            } else {
                                                                                "${message.trimEnd()} $mention "
                                                                            }
                                                                        }
                                                                    }
                                                                    // A plain tap no longer opens reply —
                                                                    // reply is by swiping left → right.
                                                                },
                                                                // ↩ double-tap = reply
                                                                onDoubleTap = { if (canSwipeReply) startReplyHere() },
                                                                onLongPress = {
                                                                    // Opens the reaction + copy menu.
                                                                    if (isReactable) {
                                                                        reactionPickerForIndex =
                                                                            if (reactionPickerForIndex == index) null else index
                                                                    }
                                                                }
                                                            )
                                                        },
                                                    style = TextStyle(
                                                        // 🌙 every colour goes through roomInkOnDark: in dark mode a
                                                        // dark one is lifted (the Luxury Bet lines were dark blue on navy)
                                                        // 🌙 dark mode: every game / bot line (Luxury Bet bets, Teen Patti,
                                                        // Ludo, 29, Royale, LowCard, Cricket, Trivia…) is plain WHITE;
                                                        // only the bot's name keeps its colour
                                                        color = if ((isBid || isGameBotMessage || lineBotKey != null) && AppAppearance.palette.dark) Color.White else if (alignAsOwnMessage && !ROOM_FLAT_LINES && !isGiftCommand && !isVoucherDrop && !isSocialCommand && !isBid) Color.White else roomInkOnDark(if (isBid) Color(0xFF1565E8) else if (isVoucherDrop) Color(0xFFF48FC2) else if (isBroadcast) Color(0xFF8A5A00) else if (isFriendRequest) Color(0xFF0E7C5A) else (messageColor ?: Navy)),
                                                        // One size for every chat line (all rooms, all
                                                        // message kinds). Set in Settings → Chat →
                                                        // Room text size (normal 14 sp, line +5 sp).
                                                        // 🎁 gift / Gift Shower lines: the chat text size in every room (no fit-to-width)
                                                        fontSize = if (isModerationLine && !isGiftCommand) moderationFitSp.sp else AppAppearance.chatTextSp.sp,
                                                        // 🎁 gift lines: room for the gift tile in every line (even gaps, nothing covered)
                                                        lineHeight = if (isModerationLine && !isGiftCommand) (moderationFitSp + 5f).sp
                                                            else if (isGiftCommand) ((AppAppearance.chatTextSp + 1) * 1.8f).sp
                                                            else (AppAppearance.chatTextSp + 5).sp,
                                                        fontWeight = if (isBroadcast || isFriendRequest) FontWeight.Bold else FontWeight.Normal,
                                                        // Gift Shower / social-command bubbles are
                                                        // CENTERED as a whole (the Card sits in the
                                                        // middle of the row), but each wrapped LINE of
                                                        // text inside must still start flush left —
                                                        // without this, a shorter first line and a
                                                        // longer second line both got centered within
                                                        // the bubble's own width, leaving uneven gaps
                                                        // on both sides of every line.
                                                        // Gift lines (gift + Gift Shower) are JUSTIFIED, like
                                                        // Word's "Justify": every full line ends at the same
                                                        // right edge whatever names / gift fill it (the last
                                                        // line stays left). Social commands stay flush left.
                                                        // ⚠ Android bug: Justify stretches the spaces but still
                                                        // draws an inline picture (gift icon) at its UN-stretched
                                                        // spot, so the icon sat on top of the words and left a gap
                                                        // where it should be. Lines with an inline picture are
                                                        // therefore flush left instead of justified.
                                                        // 📏 flush left (no Justify): Justify stretched the
                                                        // spaces into big gaps ("*GIFT    SHOWER*    swit").
                                                        textAlign = if (isSocialCommand) TextAlign.Center
                                                            // 🎁 gift / Gift Shower: every line centred (2nd line too)
                                                            else if (isGiftCommand) TextAlign.Center
                                                            else TextAlign.Unspecified
                                                    )
                                                )
                                                if (ytLink != null) {
                                                    YouTubePreviewCard(ytLink.second) { roomPendingLink = ytLink.first }
                                                }
                                                // 🌐 translation of this message (tap to hide)
                                                when (val tr = RoomTranslations[messageId]) {
                                                    is RoomTranslation.Loading -> Text(
                                                        "🌐 Translating…",
                                                        color = roomInkOnDark(Color(0xFF6B7788)),
                                                        fontSize = (AppAppearance.chatTextSp - 1).sp,
                                                        fontStyle = androidx.compose.ui.text.font.FontStyle.Italic,
                                                        modifier = Modifier.padding(top = 2.dp)
                                                    )
                                                    is RoomTranslation.Downloading -> Text(
                                                        "🌐 Downloading language (first time only)…",
                                                        color = roomInkOnDark(Color(0xFF6B7788)),
                                                        fontSize = (AppAppearance.chatTextSp - 1).sp,
                                                        fontStyle = androidx.compose.ui.text.font.FontStyle.Italic,
                                                        modifier = Modifier.padding(top = 2.dp)
                                                    )
                                                    is RoomTranslation.Done -> Text(
                                                        "🌐 " + tr.text + (if (tr.from.isNotBlank()) "  · ${roomLanguageName(tr.from)}" else ""),
                                                        color = roomInkOnDark(Color(0xFF2F5FA8)),
                                                        fontSize = (AppAppearance.chatTextSp - 1).sp,
                                                        lineHeight = (AppAppearance.chatTextSp + 3).sp,
                                                        fontStyle = androidx.compose.ui.text.font.FontStyle.Italic,
                                                        modifier = Modifier
                                                            .padding(top = 2.dp)
                                                            .clickable { RoomTranslations.remove(messageId) }
                                                    )
                                                    is RoomTranslation.Failed -> Text(
                                                        "🌐 ${tr.reason}",
                                                        color = Color(0xFFD9534F),
                                                        fontSize = (AppAppearance.chatTextSp - 2).sp,
                                                        modifier = Modifier
                                                            .padding(top = 2.dp)
                                                            .clickable { RoomTranslations.remove(messageId) }
                                                    )
                                                    null -> Unit
                                                }
                                                }
                                            }

                                            if (!ownTimeRule) {
                                                // Left side: time at the end of the text.
                                                // 🎲🎁 social lines (/roll …) and gift lines show no time, like a plain announcement.
                                                messageBodyFor(if (isSocialCommand || isGiftCommand) bodyOnly else displayedTextWithTrailingTime)
                                            } else {
                                                // Right side (own message). Children:
                                                //  0 = time, 1 = body alone, 2 = body with time at the end.
                                                // Only the chosen one is measured and placed.
                                                androidx.compose.ui.layout.Layout(
                                                    content = {
                                                        Text(
                                                            text = timeLabel,
                                                            color = Color(0xFF8A8A8A),
                                                            fontSize = 9.sp,
                                                            maxLines = 1
                                                        )
                                                        messageBodyFor(bodyOnly)
                                                        messageBodyFor(displayedTextWithTrailingTime)
                                                    }
                                                ) { measurables, constraints ->
                                                    val gapPx = 6.dp.roundToPx()
                                                    val timeMeasurable = measurables[0]
                                                    val singleMeasurable = measurables[1]
                                                    val trailingMeasurable = measurables[2]

                                                    val time = timeMeasurable.measure(
                                                        androidx.compose.ui.unit.Constraints()
                                                    )
                                                    val available = if (constraints.hasBoundedWidth)
                                                        constraints.maxWidth - time.width - gapPx
                                                    else Int.MAX_VALUE
                                                    // FIX (time stayed at the END of a one-line own message):
                                                    // "one line" used to come from maxIntrinsicWidth, which did
                                                    // not match the real text (emoji pictures etc.). Now the body
                                                    // is really laid out in the room left next to the time, and
                                                    // it is ONE line when its first and last baselines are the same.
                                                    val single = if (available > 0 && !bodyOnly.text.contains('\n'))
                                                        singleMeasurable.measure(constraints.copy(minWidth = 0, maxWidth = available))
                                                    else null
                                                    val isOneLine = single != null && run {
                                                        val first = single[androidx.compose.ui.layout.FirstBaseline]
                                                        val last = single[androidx.compose.ui.layout.LastBaseline]
                                                        first != androidx.compose.ui.layout.AlignmentLine.Unspecified &&
                                                                last != androidx.compose.ui.layout.AlignmentLine.Unspecified &&
                                                                first == last
                                                    }

                                                    if (isOneLine && single != null) {
                                                        val body = single
                                                        // Line the time up with the text's baseline.
                                                        val bodyBase = body[androidx.compose.ui.layout.FirstBaseline]
                                                        val timeBase = time[androidx.compose.ui.layout.FirstBaseline]
                                                        val timeY = if (
                                                            bodyBase != androidx.compose.ui.layout.AlignmentLine.Unspecified &&
                                                            timeBase != androidx.compose.ui.layout.AlignmentLine.Unspecified
                                                        ) (bodyBase - timeBase).coerceAtLeast(0)
                                                        else (body.height - time.height).coerceAtLeast(0)
                                                        val width = time.width + gapPx + body.width
                                                        val height = maxOf(body.height, timeY + time.height)
                                                        layout(width, height) {
                                                            time.placeRelative(0, timeY)
                                                            body.placeRelative(time.width + gapPx, 0)
                                                        }
                                                    } else {
                                                        val body = trailingMeasurable.measure(
                                                            constraints.copy(minWidth = 0)
                                                        )
                                                        // FIX (empty space right of the 1st line): wrapped text
                                                        // always takes the FULL width, so a first line that broke
                                                        // early left a gap on the right. The box is now only as wide
                                                        // as its longest line (lines start at the left, so nothing
                                                        // is cut off).
                                                        val tl = ownTextLayouts[displayedTextWithTrailingTime.text]
                                                        // (only when the box holds just the text — not a translation
                                                        // or YouTube card under it, which may be wider)
                                                        val tight = if (tl != null && tl.lineCount > 1 && tl.size.height >= body.height - 2)
                                                            (0 until tl.lineCount).maxOf { tl.getLineRight(it) }
                                                                .let { kotlin.math.ceil(it).toInt() }
                                                                .coerceIn(1, body.width)
                                                        else body.width
                                                        layout(tight, body.height) {
                                                            body.placeRelative(0, 0)
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }

                                    chatVideoUrls[messageId]?.let { RoomVideoBubble(it) }
                                    // Photo and voice messages have no text to carry the
                                    // timestamp, so they keep it on its own line.
                                    if (bubbleImageUrl != null || bubbleAudioUrl != null) {
                                        Text(
                                            text = timeLabel,
                                            modifier = Modifier
                                                .align(Alignment.End)
                                                .padding(top = 3.dp),
                                            color = Color(0xFF8A8A8A),
                                            fontSize = 9.sp
                                        )
                                    }

                                    // The tap-to-react "🙂+" icon is gone — reactions now
                                    // open via long-press on the message itself (image
                                    // bubbles and text both). Text's SelectionContainer
                                    // was removed too, so there's no longer any gesture
                                    // competing with that long-press on text either.
                                }
                            }
                        }
                        }
                    }

                    // 🎰 Luxury Bet: fixed welcome line at the top of the room.
                    if (roomName == LUXURY_BET_ROOM && LuxuryBetAccess.canSee()) {
                        item(key = "luxury-bet-welcome") { LuxuryBetWelcomeLine(luxuryBetState) }
                    }

                    if (gameRoomStatusLine != null && !botAlreadyInFeed) {
                        item(key = "game-status-line") {
                            val line = gameRoomStatusLine.orEmpty()
                            val botName = line.substringBefore(":")
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                colors = CardDefaults.cardColors(containerColor = themedSurface(0xFFFFFFFF)),
                                shape = RoundedCornerShape(14.dp)
                            ) {
                                Text(
                                    buildAnnotatedString {
                                        withStyle(SpanStyle(color = roomInkOnDark(Color(0xFF1B8A3A)), fontWeight = FontWeight.Bold)) { append(botName) }
                                        withStyle(SpanStyle(color = themedInk(0xFF16315F))) { append(":" + line.substringAfter(":")) }
                                    },
                                    fontSize = 16.sp,
                                    lineHeight = 21.sp,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                                )
                            }
                        }
                    }

                    val pinnedNow = pinnedAnnouncement.orEmpty()
                    if (pinnedNow.isNotBlank()) {
                        item(key = "room-announcement") {
                            // 📢 a pink card "📢 << text >>", like the reference app (miglife):
                            // the icon sits in the text, so a long line wraps under it
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                colors = CardDefaults.cardColors(containerColor = Color(0xFFFDDCDC)),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Text(
                                    text = "📢 << $pinnedNow >>",
                                    color = Color(0xFF2B2F38),
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Normal,
                                    lineHeight = 22.sp,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                )
                            }
                        }
                    }

                    // (Modern: "who is here" is inside the one top card — see room-manager)
                    if (AppAppearance.isClassic) item(key = "room-users") {
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(RoomHeaderBrush, RoundedCornerShape(if (AppAppearance.isClassic) 4.dp else 14.dp)),
                            colors = CardDefaults.cardColors(containerColor = Color.Transparent),
                            shape = RoundedCornerShape(if (AppAppearance.isClassic) 4.dp else 14.dp),
                            border = BorderStroke(1.dp, RoomHeaderBorder)
                        ) {
                            Column(
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
                            ) {
                                Text(
                                    text = "👫 Currently in this room:",
                                    color = RoomHeaderInk,
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Normal,
                                    lineHeight = 21.sp
                                )
                                if (roomUsernames.isNotEmpty()) {
                                    Spacer(Modifier.height(6.dp))
                                    androidx.compose.foundation.text.BasicText(
                                        text = roomUsernames.joinToString(", ") { brandMiglife(it) },
                                        style = TextStyle(
                                            color = RoomHeaderNames,
                                            fontSize = 16.sp,
                                            fontWeight = FontWeight.Normal,
                                            lineHeight = 21.sp
                                        )
                                    )
                                }
                            }
                        }
                    }

                    if (isRoomLocked) {
                        item(key = "room-locked-banner") {
                            Card(
                                modifier = Modifier.fillMaxWidth(),
                                colors = CardDefaults.cardColors(containerColor = Color(0xFF4A1B0C)),
                                shape = RoundedCornerShape(if (AppAppearance.isClassic) 4.dp else 14.dp),
                                border = BorderStroke(1.dp, Color(0xFFD85A30))
                            ) {
                                Text(
                                    text = "🔒 This room is locked. Only admins/mods can enter until it's unlocked.",
                                    color = Color(0xFFF0997B),
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                                )
                            }
                        }
                    }

                    if (AppAppearance.isClassic) item(key = "room-description") {
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(RoomHeaderBrush, RoundedCornerShape(if (AppAppearance.isClassic) 4.dp else 14.dp)),
                            colors = CardDefaults.cardColors(containerColor = Color.Transparent),
                            shape = RoundedCornerShape(if (AppAppearance.isClassic) 4.dp else 14.dp),
                            border = BorderStroke(1.dp, RoomHeaderBorder)
                        ) {
                            Text(
                                text = resolveRoomDescription(roomName, roomDescription),
                                color = RoomHeaderInk,
                                fontSize = 15.sp,
                                lineHeight = 22.sp,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
                            )
                        }
                    }

                    item(key = "room-manager") {
                        if (!AppAppearance.isClassic) {
                            // ✨ ONE card: managed by / welcome / who is here
                            val desc = resolveRoomDescription(roomName, roomDescription).trim()
                            val dLines = desc.split("\n")
                            val dHead = if (dLines.size > 1) dLines.first().trim() else "🏷️ Welcome!"
                            val dBody = (if (dLines.size > 1) dLines.drop(1).joinToString("\n") else desc).trim()
                            RoomTopOneCard(
                                manager = roomOwnerName.ifBlank { "miglife" }.let { if (isMainFounderName(it)) MIGLIFE_DISPLAY_NAME else it },
                                welcomeHead = dHead,
                                welcomeBody = dBody,
                                people = roomUsernames.map { brandMiglife(it) }
                            )
                        } else
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(RoomHeaderBrush, RoundedCornerShape(if (AppAppearance.isClassic) 4.dp else 14.dp)),
                            colors = CardDefaults.cardColors(containerColor = Color.Transparent),
                            shape = RoundedCornerShape(if (AppAppearance.isClassic) 4.dp else 14.dp),
                            border = BorderStroke(1.dp, RoomHeaderBorder)
                        ) {
                            Text(
                                text = "👥 This room is managed by: ${roomOwnerName.ifBlank { "miglife" }.let { if (isMainFounderName(it)) MIGLIFE_DISPLAY_NAME else it }}",
                                color = RoomHeaderInk,
                                fontSize = 15.sp,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 11.dp)
                            )
                        }
                    }
                }
                // ⬇ NEW MESSAGES: shown only while you are scrolled up reading
                // older lines — new lines never pull you down by force.
                // ⬇ jump to the newest line in one tap whenever the reader is well above it
                // 🔢 the number of NEW lines (also the bot lines) is written on the pill: 30 new → "30"
                if (chatListState.firstVisibleItemIndex > 3 || (newBelowCount > 0 && chatListState.canScrollBackward)) {
                    // white pill with a down chevron, like the reference app
                    Box(
                        Modifier.align(Alignment.BottomEnd).padding(end = 12.dp, bottom = 12.dp)
                            .height(32.dp).widthIn(min = 48.dp).clip(RoundedCornerShape(50))
                            .background(Color.White)
                            .border(1.dp, Color(0xFFD5E3F5), RoundedCornerShape(50))
                            .clickable {
                                newBelowCount = 0
                                newBelowStats = NewBelowStats()
                                newMsgScope.launch { chatListState.animateScrollToItem(0) }
                            }
                            .padding(horizontal = 10.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            if (newBelowCount > 0) "⌄ ${if (newBelowCount > 99) "99+" else newBelowCount.toString()}" else "⌄",
                            color = Color(0xFF2B5FD9), fontSize = 16.sp, fontWeight = FontWeight.Black
                        )
                    }
                }
                // 🎁 / 👤 name list over the left half of the chat
                // 💭 / 🎁 / 👤 the feeling list or the name list over the left of the chat
                RoomPickerOverlay(
                    pick = pick,
                    pickerNames = pickerNames,
                    photos = giftListPhotos,
                    onSetMessage = { message = it },
                    onFeelSelf = { feelSelfPick = true; message = "/feel " }
                )
            }

            // ↩ Reply preview — sits right under the chat, ABOVE every game /
            // bet box (it used to sit between the box and the text box, which
            // looked out of place). Shown while replying to a message; sending
            // clears it automatically.
            // Redesigned to match the reference: a flat full-width bar (no
            // side margins or rounded corners) with a blue accent stripe on
            // the leading edge, a back-arrow glyph, and just the sender's
            // name — no "Replying to" prefix.
            replyingToMessage?.let { (sender, snippet) ->
                RoomReplyPreviewBar(
                    name = if (sender.equals(username, true)) "You" else sender,
                    nameColor = chatNameColorOf(sender),
                    snippet = snippet,
                    onCancel = { replyingToMessage = null }
                )
            }

            if (isPhantomOfficialRoom && botRunning && phase == "BETTING") {
                LuxuryBetBox(
                    betBarCollapsed = betBarCollapsed,
                    onToggleCollapsed = { betBarCollapsed = !betBarCollapsed },
                    secondsLeft = secondsLeft,
                    betsInFlight = betsInFlight,
                    botStarting = botStarting,
                    lastBetCharacter = lastBetCharacter,
                    lastBetAmount = lastBetAmount,
                    showOwnBetMessages = showOwnBetMessages,
                    onToggleOwnBetMessages = { showOwnBetMessages = !showOwnBetMessages },
                    showBetTotals = showBetTotals,
                    myBetAmounts = myBetAmounts,
                    optimisticBetTotals = optimisticBetTotals,
                    myBetCharacters = myBetCharacters,
                    selectedBetAmount = selectedBetAmount,
                    onSelectAmount = { selectedBetAmount = it; LuxuryAmountMemory.bot = it },
                    placeBet = { character, amount -> placeBet(character, amount) },
                    chars = chars
                )
            }

            cricketState?.let { cricketGame ->
                CricketGameBox(state = cricketGame, myUid = currentUid)
                // 🎉 SIX/FOUR clapping, OUT finger, DRS third-umpire pop-ups.
                CricketCelebrationHost(messages = chatMessages, ids = chatMessageIds, roomKey = roomName, myName = username)
            }
            // 🎴 Game boxes stay folded (just the slim header bar with "+") until
            // YOU are in the game; they open when you sit down / bet and fold
            // again after your game ends. Folded = the heavy table isn't drawn.
            teenPattiState?.let { tpGame ->
                GameBoxAutoFold(roomName, tpGame.running && tpGame.players.any { it.uid == currentUid }) { tpGame.collapsed = it }
                GameWatchWrap(tpGame.collapsed, tpGame.running || tpGame.tables.any { it.running }, { tpGame.collapsed = false }) {
                    TeenPattiTable(
                        state = tpGame,
                        myUid = currentUid,
                        myUsername = username,
                        roomUsers = previousRoomUsers.values.toList()
                    )
                }
            }
            ludoState?.let { ludoGame ->
                GameBoxAutoFold(roomName, ludoGame.running && ludoGame.seatOf(currentUid) >= 0) { ludoGame.collapsed = it }
                GameWatchWrap(ludoGame.collapsed, ludoGame.running || ludoGame.tables.any { it.running }, { ludoGame.collapsed = false }) {
                    LudoTable(
                        state = ludoGame,
                        myUid = currentUid,
                        myUsername = username,
                        roomUsers = previousRoomUsers.values.toList()
                    )
                }
            }
            tnState?.let { tn ->
                GameBoxAutoFold(roomName, tn.running && tn.mySeat() >= 0) { tn.collapsed = it }
                GameWatchWrap(tn.collapsed, tn.running || tn.tables.any { it.running }, { tn.collapsed = false }) {
                    TwentyNineTable(state = tn, roomUsers = roomUsernames)
                }
            }
            triviaState?.let { tv ->
                TriviaPanel(state = tv, myIsStaff = isAdminStaff)
            }
            numGuessState?.let { NumGuessPanel(state = it) }
            horseRaceState?.let { HorseRacePanel(state = it) }
            liarDiceState?.let { LiarDicePanel(state = it) }
            royalTreasureState?.let { RoyalTreasurePanel(state = it) }
            luxuryBetState?.let { lb ->
                LuxuryBetTable(
                    state = lb,
                    showOwnBetMessages = showOwnBetMessages,
                    onToggleOwnBetMessages = { showOwnBetMessages = !showOwnBetMessages }
                )
            }

            if (lowCardState != null) {
                LowCardBetBox(lowCardState)
                LowCardVerifyDialog(lowCardState)
            }

            // Chat bar styled to match the uploaded reference:
            // navy pill -> menu -> image -> mic -> play -> message field -> emoji -> send.
            // IMPORTANT:
            // This input bar owns the bottom system insets.
            // Therefore the TextBox + Send button can NEVER move underneath
            // Android's navigation buttons / gesture area or the keyboard.
            // 🎨 MIG Royale frame: now and then (every ~8 s) its border flashes a few colours
            val royaleFrameT = androidx.compose.animation.core.rememberInfiniteTransition(label = "royaleFrame")
            val royaleFrameColor = royaleFrameT.animateColor(
                Color(0x2E1B2440), Color(0x2E1B2440),
                androidx.compose.animation.core.infiniteRepeatable(
                    androidx.compose.animation.core.keyframes<Color> {
                        durationMillis = 8000
                        Color(0x2E1B2440) at 0
                        Color(0x2E1B2440) at 5440
                        Color(0xFFEF4444) at 5600
                        Color(0xFFF59E0B) at 5920
                        Color(0xFF22C55E) at 6240
                        Color(0xFF3B82F6) at 6560
                        Color(0xFFA855F7) at 6880
                        Color(0x2E1B2440) at 7200
                        Color(0x2E1B2440) at 8000
                    }
                ),
                label = "royaleFrameColor"
            )
            Column(
                modifier = Modifier
                    .navigationBarsPadding()
                    .imePadding()
                    // MIG Royale open: its box and the chat bar are ONE card (the bar sits inside it)
                    .then(
                        if (royaleState != null) Modifier
                            .clip(RoundedCornerShape(18.dp))
                            // 3D bevel: light top edge, shaded bottom edge
                            .border(2.dp, royaleFrameColor.value, RoundedCornerShape(18.dp))
                            .padding(horizontal = 4.dp, vertical = 4.dp)
                        else Modifier
                    )
            ) {
                // Royale has no seats: "in the game" = you bet this round. It stays
                // open 90 s after the round so you can bet again next round.
                royaleState?.let { royale ->
                    GameBoxAutoFold(roomName, royale.running, graceMs = 90_000L) { royale.collapsed = it }   // open for the whole round, for everyone
                    GameWatchWrap(royale.collapsed, royale.running, { royale.collapsed = false }) {
                        RoyaleTable(state = royale, embedded = true)
                    }
                }

                // 🖼 the waiting photo (C2), ABOVE the bar like the web: ✕ removes it,
                // ✏️ edits it; ➤ sends it with whatever is written (or alone)
                if (pendingRoomImageUri != null) {
                    Row(Modifier.fillMaxWidth().padding(start = 10.dp, end = 10.dp, top = 6.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(64.dp)) {
                            val thumb = pendingImagePreviewBitmap
                            if (thumb != null) Image(
                                bitmap = thumb.asImageBitmap(), contentDescription = "Photo to send",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize().shadow(4.dp, RoundedCornerShape(12.dp)).clip(RoundedCornerShape(12.dp))
                            ) else Box(Modifier.fillMaxSize().clip(RoundedCornerShape(12.dp)).background(MigSurfaceSoft))
                            Box(
                                Modifier.align(Alignment.TopEnd).offset(x = 6.dp, y = (-6).dp).size(22.dp).clip(CircleShape).background(Color(0xFF1B2440))
                                    .clickable { pendingRoomImageUri = null },
                                contentAlignment = Alignment.Center
                            ) { Text("✕", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Black) }
                        }
                        Column(Modifier.padding(start = 12.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text("1 photo · ", color = Color(0xFF5B6585), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                Text("✏️ Edit", color = Color(0xFF2563EB), fontSize = 12.sp, fontWeight = FontWeight.Bold,
                                    modifier = Modifier.clickable {
                                        editingRoomImageUri = pendingRoomImageUri
                                        pendingRoomImageUri = null
                                    })
                            }
                            Text("Write something (optional), then ➤", color = Color(0xFF8A97A8), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .then(
                            // 🫧 Glass theme: a clear glass bar with a bright rim (was navy)
                            if (glassUiOn()) Modifier
                                .background(
                                    Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.55f), Color.White.copy(alpha = 0.28f))),
                                    RoundedCornerShape(34.dp)
                                )
                                .border(1.5.dp, Color.White.copy(alpha = 0.95f), RoundedCornerShape(34.dp))
                            else Modifier.background(
                                Navy,
                                RoundedCornerShape(34.dp)
                            )
                        )
                        .padding(horizontal = 5.dp, vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .width(if (glassUiOn()) 30.dp else 27.dp)
                            .height(if (glassUiOn()) 30.dp else 27.dp)
                            .then(
                                // light-blue glass (white on the white bar was hard to see)
                                if (glassUiOn()) Modifier
                                    .shadow(3.dp, CircleShape, ambientColor = Color(0x552850A0), spotColor = Color(0x552850A0))
                                    .clip(CircleShape)
                                    .background(Brush.verticalGradient(listOf(Color(0xFFE8F1FF), Color(0xFFBFDBFE))))
                                    .glassShine(CircleShape, 1.5.dp, soft = true)
                                else Modifier.background(Color.White.copy(alpha = 0.15f), CircleShape)
                            )
                            .clickable { showRoomSettings = true },
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "⋮",
                            color = if (glassUiOn()) Color(0xFF1E3A6E) else White,
                            fontSize = 17.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }

                    // While recording the ring pulses. It is the only moving thing in
                    // the input row, so "the mic is live" is readable at a glance
                    // without needing to read the timer. The transition is created
                    // only while recording — an always-on infinite animation would
                    // keep the room feed requesting frames and draining battery even
                    // when nobody is using the mic.
                    val micPulse = if (isRecordingVoice) {
                        val micPulseTransition = rememberInfiniteTransition(label = "micPulse")
                        val pulse by micPulseTransition.animateFloat(
                            initialValue = 0.35f,
                            targetValue = 1f,
                            animationSpec = infiniteRepeatable(
                                animation = tween(750, easing = FastOutSlowInEasing),
                                repeatMode = RepeatMode.Reverse
                            ),
                            label = "micPulseAlpha"
                        )
                        pulse
                    } else {
                        1f
                    }

                    // ■ Stop button, only while recording (🎤 itself is the round
                    // button on the right when the message box is empty).
                    if (isRecordingVoice) Box(
                        modifier = Modifier
                            .size(ChatBarButtonSize + 5.dp)
                            .shadow(3.dp, CircleShape,
                                ambientColor = if (isRecordingVoice) Red else Color(0xFF0072FF),
                                spotColor = if (isRecordingVoice) Red else Color(0xFF0072FF))
                            .background(
                                if (isRecordingVoice) {
                                    Brush.linearGradient(listOf(Color(0xFFFF5252), Color(0xFFD32F2F)))
                                } else {
                                    Brush.linearGradient(listOf(Color(0xFF00C6FF), Color(0xFF0072FF)))
                                },
                                CircleShape
                            )
                            .border(
                                width = if (isRecordingVoice) 2.dp else 0.dp,
                                color = if (isRecordingVoice) White.copy(alpha = micPulse) else Color.Transparent,
                                shape = CircleShape
                            )
                            .clickable {
                                if (!canShareVoice && !isRecordingVoice) {
                                    Toast.makeText(
                                        roomMediaContext,
                                        "Your role is not allowed to share pictures or voice.",
                                        Toast.LENGTH_SHORT
                                    ).show()
                                } else {
                                    onMicButtonTapped()
                                }
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        if (isRecordingVoice) {
                            Box(
                                Modifier
                                    .size(11.dp)
                                    .background(White, RoundedCornerShape(2.5.dp))
                            )
                        } else {
                            ChatBarMicGlyph(Modifier.size(ChatBarGlyphSize))
                        }
                    }

                    // While the mic is live, a bar with the time takes the message
                    // box's place. The time turns gold for the last ten seconds.
                    if (isRecordingVoice) {
                        val secondsLimit = MaxVoiceRecordingMs / 1000
                        val nearLimit = voiceElapsedSeconds >= secondsLimit - 10
                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .padding(vertical = 3.dp)
                                .height(38.dp)
                                .background(MigCardSurface, RoundedCornerShape(19.dp))
                                .border(1.5.dp, Color(0xFFFCA5A5), RoundedCornerShape(19.dp))
                                .padding(horizontal = 12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(9.dp)
                                    .background(Red.copy(alpha = micPulse), CircleShape)
                            )
                            Spacer(Modifier.width(7.dp))
                            Text(
                                text = "${voiceElapsedSeconds / 60}:${(voiceElapsedSeconds % 60).toString().padStart(2, '0')} / ${secondsLimit / 60}:${(secondsLimit % 60).toString().padStart(2, '0')}",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (nearLimit) Color(0xFFD97706) else MigInk
                            )
                            Spacer(Modifier.weight(1f))
                            Text("Tap ■ to stop", fontSize = 11.sp, color = Color.Gray, maxLines = 1)
                        }
                    }

                    // 🎰 Luxury Bet: the round START button sits here in the input
                    // row (next to the mic), like Luxury Bot's ▶. Gold ▶ = start a
                    // round. While a round runs it just shows ⏳ — no seconds count
                    // here (the timer is only in the bet box).
                    luxuryBetState?.let { lb ->
                        if (LuxuryBetAccess.canSee()) {
                            val lbRunning = lb.running
                            Box(
                                modifier = Modifier
                                    .width(31.dp)
                                    .height(31.dp)
                                    .background(if (lbRunning) Navy else Gold, CircleShape)
                                    .border(1.dp, Gold, CircleShape)
                                    .clickable(enabled = !lbRunning && !lb.starting) { luxuryBetStart(lb) },
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = when {
                                        lb.starting && !lbRunning -> "…"
                                        lbRunning -> "⏳"
                                        else -> "▶"
                                    },
                                    color = White,
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }

                    // Play / Stop button is shown ONLY in the official Luxury Bot room.
                    if (isPhantomOfficialRoom) {
                        Box(
                            modifier = Modifier
                                .width(31.dp)
                                .height(31.dp)
                                .background(
                                    if (botRunning) Red else Gold,
                                    CircleShape
                                )
                                .clickable {
                                    // While the start is on its way ("…"), taps do nothing.
                                    if (botStarting) return@clickable
                                    if (botRunning) {
                                        if (isAdminStaff) {
                                            // Same server stop as !stop: refunds the bets first.
                                            adminStopRunningBot()
                                        } else {
                                            appendChatMessage("${if (isLowCardOfficial) "LowCard Bot" else botName}: Only Admin Staff can stop the bot while it is running.")
                                        }
                                    } else {
                                        // Any signed-in user may START a round —
                                        // startBotExplicitly() now calls the
                                        // startLuxuryRound Cloud Function, so this
                                        // works for normal users too, same as !start.
                                        startBotExplicitly()
                                    }
                                },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = if (botStarting) "…" else if (botRunning) "■" else "▶",
                                color = White,
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    val readyVoice = pendingVoiceFile
                    if (readyVoice != null && !isRecordingVoice) {
                        // Finished recording, shown right in the chat box:
                        // ✕ discards it, the ➤ button next to the box sends it.
                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .height(40.dp)
                                .clip(RoundedCornerShape(20.dp))
                                .background(Brush.linearGradient(listOf(Navy, MigBlue)))
                                .border(1.dp, Gold.copy(alpha = 0.45f), RoundedCornerShape(20.dp))
                                .padding(start = 4.dp, end = 12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(32.dp)
                                    .clip(CircleShape)
                                    .background(Red.copy(alpha = 0.9f))
                                    .clickable { discardPendingVoice() },
                                contentAlignment = Alignment.Center
                            ) {
                                Text("✕", color = White, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                            }
                            Spacer(Modifier.width(8.dp))
                            Text("🎤", fontSize = 13.sp)
                            Spacer(Modifier.width(6.dp))
                            Row(
                                modifier = Modifier.weight(1f),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(2.dp)
                            ) {
                                VoiceWaveformPattern.forEach { base ->
                                    Box(
                                        modifier = Modifier
                                            .width(2.dp)
                                            .height((base * 18f).dp)
                                            .clip(RoundedCornerShape(1.dp))
                                            .background(Gold.copy(alpha = 0.8f))
                                    )
                                }
                            }
                            Text(
                                "${pendingVoiceSeconds}s",
                                color = White,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    } else if (!isRecordingVoice) Row(
                        modifier = Modifier
                            .weight(1f)
                            // The message box: a soft blue → purple → sky edge around
                            // a light box, with 🖼 photo inside on the left and 🙂
                            // on the right. It grows with the text (up to 5 lines).
                            .padding(vertical = 3.dp)
                            .heightIn(min = 38.dp, max = 124.dp)
                            .then(
                                // 🫧 Glass theme: clear WHITE glass inside, the colour only on the rim
                                // (the see-through inside used to show the colour fill under it)
                                if (isGlassTheme() && !AppAppearance.isClassic) Modifier
                                    .clip(RoundedCornerShape(19.dp))
                                    .background(Brush.linearGradient(listOf(Color.White.copy(alpha = 0.82f), Color.White.copy(alpha = 0.55f))))
                                    .border(
                                        1.5.dp,
                                        Brush.linearGradient(listOf(Color(0xFF5B8DEF), Color(0xFF8B6CF0), Color(0xFF3FB6F2))),
                                        RoundedCornerShape(19.dp)
                                    )
                                    .padding(1.5.dp)
                                else Modifier
                                    .background(
                                        Brush.linearGradient(listOf(Color(0xFF5B8DEF), Color(0xFF8B6CF0), Color(0xFF3FB6F2))),
                                        RoundedCornerShape(19.dp)
                                    )
                                    .padding(1.5.dp)
                                    .background(MigCardSurface, RoundedCornerShape(18.dp))
                            )
                            .padding(start = 3.dp, end = 8.dp, top = 3.dp, bottom = 3.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // 🖼 Photo — pink → purple gradient, white photo glyph.
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .background(ChatPhotoBrush, CircleShape)
                                .clip(CircleShape)
                                .glassShine(CircleShape, 1.5.dp, soft = true)
                                .clickable {
                                    if (!canShareMedia && !canShareVideo) {
                                        Toast.makeText(
                                            roomMediaContext,
                                            "Your role is not allowed to share pictures or voice.",
                                            Toast.LENGTH_SHORT
                                        ).show()
                                    } else {
                                        // Picking only creates a pending preview; nothing is uploaded yet.
                                        // 🎬 people allowed to share video can pick a video here too
                                        pickRoomImageLauncher.launch(
                                            androidx.activity.result.PickVisualMediaRequest(
                                                when {
                                                    canShareVideo && canShareMedia -> androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia.ImageAndVideo
                                                    canShareVideo -> androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia.VideoOnly
                                                    else -> androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia.ImageOnly
                                                }
                                            )
                                        )
                                    }
                                },
                            contentAlignment = Alignment.Center
                        ) {
                            ChatBarPhotoGlyph(Modifier.size(15.dp))
                        }
                        Spacer(Modifier.width(8.dp))
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .verticalScroll(rememberScrollState()),
                            contentAlignment = Alignment.CenterStart
                        ) {
                            // Cursor goes to the END whenever the text is set from code
                            // (e.g. tapping "Everyone" fills "/gift all " ).
                            var inputValue by remember { mutableStateOf(TextFieldValue(message, TextRange(message.length))) }
                            val shownValue =
                                if (inputValue.text == message) inputValue
                                else TextFieldValue(message, TextRange(message.length))
                            // 🙂 emotes show as pictures in the box (EmoteInputField.kt)
                            EmoteInputField(
                                text = message,
                                onTextChange = { message = it },
                                hintText = "Type a message…",
                                textSizeSp = 14f,
                                // 2026-12-01 (miglife): white in dark mode — the dark ink was unreadable on the dark box
                                textColor = if (AppAppearance.palette.dark) Color.White else MigInk,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .focusRequester(emoteFocusRequester),
                                onFocus = { showClassicEmotePicker = false },
                                focusNow = RoomFront.focusTicks[roomName] ?: 0,
                                cursorNow = RoomFront.cursorTicks[roomName] ?: 0,
                                composeFocus = { emoteFocusRequester.requestFocus() },
                                // 🖼 a GIF / sticker from the keyboard → sent like a photo (same Share Permissions)
                                onKeyboardImage = { uri, _ ->
                                    if (!canShareMedia) {
                                        Toast.makeText(roomMediaContext, "Your role is not allowed to share pictures.", Toast.LENGTH_SHORT).show()
                                    } else sendImageMessage(uri)
                                }
                            )
                        }

                        Spacer(Modifier.width(6.dp))

                        // The classic emote picker toggle, now shown INSIDE the
                        // message field itself (trailing icon) instead of as a
                        // separate button next to it.
                        Box(
                            modifier = Modifier
                                .width(24.dp)
                                .height(24.dp)
                                .clickable {
                                    if (showClassicEmotePicker) {
                                        // Picker -> keyboard
                                        showClassicEmotePicker = false
                                        emoteFocusRequester.requestFocus()
                                        emoteKeyboard?.show()
                                    } else {
                                        // Keyboard -> picker. Dropping focus closes the
                                        // keyboard for sure and lets a later tap on the
                                        // message box close the picker again.
                                        emoteKeyboard?.hide()
                                        emoteFocusManager.clearFocus()
                                        showClassicEmotePicker = true
                                    }
                                },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = if (showClassicEmotePicker) "⌨️" else "🙂",
                                fontSize = if (glassUiOn()) 20.sp else 17.sp
                            )
                        }
                    }

                    // ➤ Send — "Purple Wave": purple → blue gradient (matches the
                    // photo + mic buttons), white paper plane, a shine that sweeps
                    // across only while there is something to send, and the plane
                    // flies off and comes back on every send. Green while a voice
                    // clip is waiting to be sent.
                    val voiceWaiting = pendingVoiceFile != null && !isRecordingVoice
                    val canSend = voiceWaiting || message.isNotBlank() || pendingRoomImageUri != null
                    // Empty box: this button is 🎤 (tap to record).
                    val showMic = !canSend
                    val sendFly = remember { Animatable(0f) }
                    val sendScope = rememberCoroutineScope()
                    val sendShine = if (canSend && appInForeground) {
                        val t = rememberInfiniteTransition(label = "sendShine")
                        val v by t.animateFloat(
                            initialValue = -1f, targetValue = 2f,
                            animationSpec = infiniteRepeatable(tween(2400, easing = LinearEasing)),
                            label = "sendShineX"
                        )
                        v
                    } else -2f
                    if (!isRecordingVoice) Box(
                        modifier = Modifier
                            .size(ChatBarButtonSize + 5.dp)
                            .shadow(4.dp, CircleShape,
                                ambientColor = if (voiceWaiting) Color(0xFF00B37E) else if (showMic) Color(0xFF0072FF) else Color(0xFF5B5BF0),
                                spotColor = if (voiceWaiting) Color(0xFF00B37E) else if (showMic) Color(0xFF0072FF) else Color(0xFF5B5BF0))
                            .clip(CircleShape)
                            .background(
                                if (voiceWaiting) {
                                    Brush.linearGradient(listOf(Color(0xFF43E97B), Color(0xFF00B37E)))
                                } else if (showMic) {
                                    Brush.linearGradient(listOf(Color(0xFF00C6FF), Color(0xFF0072FF)))
                                } else {
                                    ChatSendBrush
                                }
                            )
                            // 🫧 Glass theme: a glass rim + shine over its own colour
                            .glassShine(CircleShape, soft = true)
                            .drawWithContent {
                                drawContent()
                                if (sendShine > -1.5f) {
                                    val x = size.width * sendShine
                                    drawRect(
                                        Brush.linearGradient(
                                            0f to Color.Transparent,
                                            0.5f to Color.White.copy(alpha = 0.45f),
                                            1f to Color.Transparent,
                                            start = androidx.compose.ui.geometry.Offset(x - size.width * 0.35f, 0f),
                                            end = androidx.compose.ui.geometry.Offset(x + size.width * 0.35f, size.height)
                                        )
                                    )
                                }
                            }
                            .clickable {
                                if (showMic) {
                                    if (!canShareVoice) {
                                        Toast.makeText(
                                            roomMediaContext,
                                            "Your role is not allowed to share pictures or voice.",
                                            Toast.LENGTH_SHORT
                                        ).show()
                                    } else {
                                        onMicButtonTapped()
                                    }
                                    return@clickable
                                }
                                // A recording waiting in the box is sent first.
                                if (pendingVoiceFile != null && !isRecordingVoice) {
                                    sendPendingVoice()
                                    sendScope.launch { sendFly.snapTo(0f); sendFly.animateTo(1f, tween(450)) ; sendFly.snapTo(0f) }
                                    return@clickable
                                }
                                val text = message.trim()
                                // 🖼 a photo is waiting: it goes with these words as one message
                                val waitingPhoto = pendingRoomImageUri
                                if (waitingPhoto != null) {
                                    pendingRoomImageUri = null
                                    message = ""
                                    showClassicEmotePicker = false
                                    sendImageMessage(waitingPhoto, text)
                                    sendScope.launch { sendFly.snapTo(0f); sendFly.animateTo(1f, tween(450)) ; sendFly.snapTo(0f) }
                                    return@clickable
                                }
                                if (text.isNotEmpty()) {
                                    handleCommand(text)
                                    message = ""
                                    // Sending closes the picker — it only stays
                                    // open across multiple picks up until then.
                                    showClassicEmotePicker = false
                                    sendScope.launch { sendFly.snapTo(0f); sendFly.animateTo(1f, tween(450)) ; sendFly.snapTo(0f) }
                                }
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        if (showMic) ChatBarMicGlyph(Modifier.size(ChatBarGlyphSize)) else ChatBarSendGlyph(
                            Modifier
                                .size(ChatBarGlyphSize)
                                .graphicsLayer {
                                    // 0 → 0.5 flies out to the top-right, 0.5 → 1 comes back in from the bottom-left.
                                    val f = sendFly.value
                                    val d = 14.dp.toPx()
                                    if (f in 0.001f..0.999f) {
                                        val p = if (f < 0.5f) f / 0.5f else (f - 0.5f) / 0.5f - 1f
                                        translationX = d * p
                                        translationY = -d * p
                                        alpha = if (f < 0.5f) 1f - f / 0.5f else (f - 0.5f) / 0.5f
                                    }
                                }
                        )
                    }
                }

                // Shown only after the keyboard has fully closed, so the two never overlap.
                if (showClassicEmotePicker && !emoteImeVisible) {
                    // The classic emote picker — a tappable grid of
                    // all 120 classic emote images. Tapping one inserts its
                    // punctuation trigger (e.g. ":)") into the message box, the
                    // same text EmoteAwareText already knows how to render back
                    // into the image once the message is sent — no new
                    // send-time handling needed, this only adds a way to pick
                    // one without already knowing/typing its exact symbol.
                    //
                    // THE ACTUAL FIX for "picker closes after one pick, have to
                    // reopen it for a second emote": showClassicEmotePicker
                    // used to be set to false right here, on every tap — it now
                    // stays open so several emotes can be added in a row; the
                    // person closes it themselves (the same toggle button that
                    // opened it) once they're done.
                    MigEmoteAndStickerPicker(
                        onBackspace = { message = removeLastEmoteOrChar(message) },
                        onPick = { trigger -> message += "$trigger " },
                        onSticker = { sendSticker(it) }
                    )
                }
            }
        }


        // /whois [username] popup
        whoisInfo?.let { w -> WhoisCard(w) { whoisInfo = null } }

        // /checktag [username] popup
        tagCheckResult?.let { (who, tagged) ->
            AlertDialog(
                onDismissRequest = { tagCheckResult = null },
                title = { Text("🏷 Tag Check") },
                text = {
                    Text(
                        if (tagged) "$who is already tagged." else "$who is not tagged.",
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (tagged) Color(0xFF2E7D32) else Color(0xFF5A6E8C)
                    )
                },
                confirmButton = { TextButton(onClick = { tagCheckResult = null }) { Text("OK") } }
            )
        }

        // Shown only when a Gift Shower could not reach everyone.
        showerReport?.let { report ->
            AlertDialog(
                onDismissRequest = { showerReport = null },
                title = { Text("🎁 Gift Shower") },
                text = { Text(report) },
                confirmButton = { TextButton(onClick = { showerReport = null }) { Text("OK") } }
            )
        }

        viewingImageUrl?.let { url ->
            FullScreenImageViewer(url = url) { viewingImageUrl = null }
        }

        // 🎆 Someone won Cricket / LowCard / Ludo → fireworks for the whole room
        // (drawn over everything, takes no touches).
        RoomFireworksHost(messages = chatMessages, ids = chatMessageIds, roomKey = roomName)
        // ❤️ "/love @name" or "/heart @name" → hearts float up on everyone's screen.
        RoomHeartsHost(messages = chatMessages, ids = chatMessageIds, types = chatMessageTypes, roomKey = roomName)
        // (🎁 gift rain is OFF — miglife asked; RoomGiftRain.kt stays for later)
        // ✨ Someone with an Entry Effect came in → everyone in the room sees it, live.
        // Only in CHAT rooms (never official game rooms or their "#2" tables).
        // A chat room with a game bot on shows them too — except while a game
        // is actually running there.
        if (!isEntryFxGameRoom(roomName, isGameRoomLeftChat)) {
            val botGameRunning = when (roomActiveBot) {
                "lowcard" -> lowCardState?.running == true
                "cricket" -> cricketState?.running == true
                "trivia" -> triviaState?.running == true
                else -> false
            }
            EntryEffectHost(
                messages = chatMessages, ids = chatMessageIds, types = chatMessageTypes,
                roomKey = roomName, myName = username, blocked = botGameRunning,
                createdMs = chatCreatedMs,
                sinceMs = roomEntryServerTimestamp?.toDate()?.time ?: 0L
            )
        }

        // Running kick votes: who, how many votes, seconds left, and a Vote button.
        if (activeKickVotes.isNotEmpty()) {
            KickVoteBanner(
                votes = activeKickVotes,
                nowMillis = { kickVoteNow },
                myName = username,
                myUid = currentUid,
                onVote = { target -> callVoteKick("vote", target) },
                modifier = Modifier.align(Alignment.TopCenter)
            )
        }

        if (showPrivateRoomInfo) {
            // Room Info shows the SAME text as the room's welcome card: the saved description
            // if there is one, otherwise the built-in welcome (public rooms). So the field
            // is never "empty" while the card shows a text — and saving writes it.
            val roomInfoDescription =
                if (roomIsUserRoom) roomDescription else resolveRoomDescription(roomName, roomDescription)
            PrivateRoomInfoScreen(
                roomName = roomName,
                ownerName = if (roomIsUserRoom) roomOwnerName else roomOwnerName.ifBlank { "miGlife" },
                capacityText = roomMaxUsers,
                capacityEditable = !roomCapacityEnforced,
                description = roomInfoDescription,
                notificationsOn = roomNotifyOn,
                lockLevel = roomLockLevel,
                publicKick = roomPublicKick,
                allowMedia = roomAllowMedia,
                allowVideo = roomAllowVideo,
                moderators = roomModerators,
                superMods = roomSuperMods,
                showSuperMods = roomIsUserRoom,
                showPublicKick = !roomIsUserRoom,
                roomMembers = roomUsernames,
                canManage = if (roomIsUserRoom) canManagePrivateRoom else isRoomAdmin,
                canEdit = (if (roomIsUserRoom) canManagePrivateRoom else isRoomAdmin) || (!roomIsUserRoom && isRoomMod),
                canAssignSuperMod = canAssignSuperMod,
                onClose = { showPrivateRoomInfo = false },
                onToggleNotifications = {
                    roomNotifyOn = !roomNotifyOn
                    roomNotifyPrefs.edit().putBoolean("notify_$roomName", roomNotifyOn).apply()
                },
                onSave = { newDescription, newCapacity, newLock, newPublicKick, newMedia, newVideo, newMods, newSupers ->
                    val authorized = if (roomIsUserRoom) canManagePrivateRoom else isRoomAdmin
                    val onlyLevelChanged =
                        newDescription.trim() == roomInfoDescription.trim() &&
                                (newCapacity == null || newCapacity.toString() == roomMaxUsers) &&
                                newPublicKick == roomPublicKick &&
                                newMedia == roomAllowMedia &&
                                newVideo == roomAllowVideo
                    when {
                        authorized -> {
                            savePrivateRoomSettings(
                                newDescription, newCapacity, newLock, newPublicKick, newMedia, newVideo, newMods, newSupers
                            )
                            true
                        }
                        // Staff of a public room may change only its entry level.
                        !roomIsUserRoom && isRoomMod && onlyLevelChanged -> {
                            if (newLock != roomLockLevel) setRoomEnterLevel(newLock)
                            true
                        }
                        else -> {
                            Toast.makeText(
                                roomMediaContext,
                                "You are not authorized to update this room!",
                                Toast.LENGTH_SHORT
                            ).show()
                            false
                        }
                    }
                },
                // 👑 miglife can give any room to another MIG ID (server: founderTransferRoomOwner)
                canTransferOwner = isMainFounderName(username),
                onTransferOwner = { newOwner ->
                    migFunctions().getHttpsCallable("founderTransferRoomOwner")
                        .call(mapOf("roomName" to roomName, "newOwner" to newOwner))
                        .addOnSuccessListener { r ->
                            val name = (r.data as? Map<*, *>)?.get("ownerName")?.toString() ?: newOwner
                            Toast.makeText(roomMediaContext, "👑 $name is now the owner of $roomName", Toast.LENGTH_SHORT).show()
                        }
                        .addOnFailureListener { e ->
                            Toast.makeText(roomMediaContext, e.message ?: "Could not change the owner.", Toast.LENGTH_LONG).show()
                        }
                }
            )
        }

        if (showCommandList) {
            RoomCommandListPage(
                onPick = { cmd ->
                    message = cmd
                    showCommandList = false
                    RoomFront.focus(roomName)
                },
                onBack = { showCommandList = false }
            )
        }
        // 💭 FeelMig (from the ⋮ menu): tap a feeling → it is sent in this room
        if (showFeelGallery) RoomFeelGalleryDialog(feelUi, roomName, username, myLevelForPresence)
        // 🔊 SoundMig (from the ⋮ menu): tap a sound → it plays in this room
        if (feelUi.showSounds) {
            androidx.compose.ui.window.Dialog(
                onDismissRequest = { feelUi.showSounds = false; RoomSound.stop() },
                properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)
            ) { SoundMigPage(roomName = roomName, onBack = { feelUi.showSounds = false }) }
        }
        // ⋮ Room menu — a small list above the ⋮ button (7 items, like the reference)
        if (showRoomSettings) {
            RoomMiniMenu(
                isFavorite = isFavoriteRoom,
                onDismiss = { showRoomSettings = false },
                onFeel = { showRoomSettings = false; showFeelGallery = true },
                onSound = { showRoomSettings = false; feelUi.showSounds = true },
                onInfo = {
                    showRoomSettings = false
                    showPrivateRoomInfo = true
                },
                onToggleFavorite = {
                    showRoomSettings = false
                    val nextFavorites = roomFavoritePrefs.getStringSet("favorites", emptySet())
                        .orEmpty().toMutableSet()
                    if (!nextFavorites.add(roomName)) nextFavorites.remove(roomName)
                    roomFavoritePrefs.edit().putStringSet("favorites", nextFavorites).apply()
                    isFavoriteRoom = roomName in nextFavorites
                },
                onClearChat = {
                    showRoomSettings = false
                    clearRoomChatForMe()
                },
                onBalance = {
                    showRoomSettings = false
                    val balanceUid = currentUid
                    balanceDialogSub = ""
                    balanceDialogValue = null
                    if (balanceUid == null) {
                        balanceDialogText = "You are not signed in."
                    } else {
                        balanceDialogText = "Checking..."
                        db.collection("users").document(balanceUid).get()
                            .addOnSuccessListener { doc ->
                                val balanceValue = when (val raw = doc.get("balance")) {
                                    is Number -> raw.toLong()
                                    is String -> raw.trim().toLongOrNull() ?: 0L
                                    else -> 0L
                                }
                                balanceDialogSub = "${formatCoins(balanceValue)} coins"
                                balanceDialogLevel = (doc.get("level") as? Number)?.toInt() ?: 1
                                balanceDialogXp = (doc.get("xp") as? Number)?.toLong() ?: 0L
                                balanceDialogValue = balanceValue
                                balanceDialogText = String.format(Locale.US, "%,d", balanceValue)
                            }
                            .addOnFailureListener {
                                balanceDialogText = "Could not load your balance."
                            }
                    }
                },
                onPeople = {
                    showRoomSettings = false
                    adminAction = null
                    showParticipantsPage = true
                },
                onKick = {
                    showRoomSettings = false
                    showPrivateKickPicker = true
                },
                onLeave = {
                    showRoomSettings = false
                    onLeaveRoom()
                }
            )
        }

        // 👥 Room Participants — slides in from the right; ••• per person
        if (showParticipantsPage) {
            RoomParticipantsDrawer(
                names = roomUsernames,
                myName = username,
                canKick = canKickHere,
                // ⚙️ administrator badge (like the web list)
                // 🪙 G3: every badge after the name — role coins (A / S / MT / CR / M / EB)
                // and the Style Studio badges switched ON (picture or emoji in the ring),
                // the same list as the enter / left lines
                badgeFor = { name ->
                    val key = name.lowercase(Locale.getDefault())
                    // 👑 owner · 🌟 super mod · orange MOD coin = moderator of THIS room (like the web)
                    val roomMark = when {
                        roomOwnerName.isNotBlank() && name.equals(roomOwnerName, true) -> listOf("👑")
                        key in roomSuperMods -> listOf("🌟")
                        key in roomModerators -> listOf(ROOM_MOD_TOKEN)
                        else -> emptyList()
                    }
                    ((roomUserShopBadges[key] ?: roleBadgesFor(roomUserRoles[key])) + roomMark)
                        .distinct().joinToString(" ")
                },
                badgeImageFor = { emoji -> BADGE_EMOJI_TO_ROLE_KEY[emoji]?.let { badgeImageUrls[it] } },
                // "Currently in this room": each name in its role colour (Admin, Staff, Owner,
                // Super Mod, Mod, Mentor… and the Color Shop colour), same as the chat line
                colorFor = { name -> chatNameColorOf(name) },
                onDismiss = { showParticipantsPage = false },
                onProfile = { name ->
                    showParticipantsPage = false
                    viewingParticipant = name
                },
                onMention = { name ->
                    showParticipantsPage = false
                    val mention = "@$name"
                    if (!message.contains(mention)) {
                        message = if (message.isBlank()) "$mention " else "${message.trimEnd()} $mention "
                    }
                },
                onKick = { name ->
                    showParticipantsPage = false
                    if (privateTargetProtected(name)) {
                        Toast.makeText(roomMediaContext, "You can't kick $name", Toast.LENGTH_SHORT).show()
                    } else kickPrivateRoomUser(name)
                },
                onBump = { name ->
                    showParticipantsPage = false
                    if (privateTargetProtected(name)) {
                        Toast.makeText(roomMediaContext, "You can't bump $name", Toast.LENGTH_SHORT).show()
                    } else bumpUser(name)
                }
            )
        }

        if (viewingParticipant != null) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    // 🫧 Glass theme: the Lobby sky behind the profile (a navy page made
                    // the clear glass cards dark and the writing hard to read)
                    .neighbourPageBg(Navy)
            ) {
                Column(Modifier.fillMaxSize()) {
                    ProfilePage(
                        username = viewingParticipant.orEmpty(),
                        onEditProfile = {},
                        isOwnProfile = false,
                        onBack = { viewingParticipant = null }
                    )
                }
            }
        }

        // ==================== ATTACHMENT CONFIRMATION UI ====================
        // Selecting a photo never posts it immediately. The user must explicitly SEND.
        blockPopup?.let { (who, on) ->
            BlockDonePopup(who, on) { blockPopup = null }
        }
        editingRoomVideoUri?.let { vUri ->
            VideoEditorDialog(
                uri = vUri,
                maxSec = VideoRules.maxSeconds(shareTable),
                sendLabel = "Send",
                onCancel = { editingRoomVideoUri = null },
                onDone = { edit ->
                    editingRoomVideoUri = null
                    sendRoomVideo(vUri, edit)
                }
            )
        }
        editingRoomImageUri?.let { editUri ->
            MigPhotoEditor(
                uri = editUri,
                onCancel = { pendingRoomImageUri = editUri; editingRoomImageUri = null },
                onSend = { edited ->
                    editingRoomImageUri = null
                    pendingRoomImageUri = edited
                }
            )
        }

        if (showImageSendConfirmation && pendingRoomImageUri != null) {
            AlertDialog(
                onDismissRequest = {
                    pendingRoomImageUri = null
                    pendingImagePreviewBitmap = null
                    showImageSendConfirmation = false
                },
                shape = RoundedCornerShape(20.dp),
                containerColor = MigSurface,
                title = { MediaDialogTitle(glyph = "🖼️", title = "Send this photo?") },
                text = {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            "Nothing leaves your device until you press Send.",
                            color = MigMuted,
                            fontSize = 12.sp
                        )
                        Spacer(Modifier.height(12.dp))
                        pendingImagePreviewBitmap?.let { bitmap ->
                            Image(
                                bitmap = bitmap.asImageBitmap(),
                                contentDescription = "Selected photo preview",
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(max = 260.dp)
                                    .clip(RoundedCornerShape(14.dp))
                                    .border(1.dp, Gold.copy(alpha = 0.35f), RoundedCornerShape(14.dp)),
                                contentScale = ContentScale.Fit
                            )
                        } ?: Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(160.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(MigSurfaceSoft),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("Preparing preview", color = MigMuted, fontSize = 12.sp)
                        }
                    }
                },
                confirmButton = {
                    Button(onClick = {
                        val uri = pendingRoomImageUri
                        showImageSendConfirmation = false
                        pendingRoomImageUri = null
                        pendingImagePreviewBitmap = null
                        if (uri != null) sendImageMessage(uri)
                    }) {
                        Text("SEND")
                    }
                },
                dismissButton = {
                    Row {
                        // ✏️ crop, filters, draw, text … before it goes to the room
                        TextButton(onClick = {
                            editingRoomImageUri = pendingRoomImageUri
                            pendingRoomImageUri = null
                            pendingImagePreviewBitmap = null
                            showImageSendConfirmation = false
                        }) {
                            Text("✏️ EDIT")
                        }
                        TextButton(onClick = {
                            pendingRoomImageUri = null
                            pendingImagePreviewBitmap = null
                            showImageSendConfirmation = false
                        }) {
                            Text("CANCEL")
                        }
                    }
                }
            )
        }

        // Opened by tapping a reaction chip. Purely local: no read receipt, no
        // write, nobody else in the room is told this was opened.
        reactionViewerEmoji?.let { viewerEmoji ->
            // 👥 design B3: a small card right above the reaction
            RoomReactorsPopup(
                emoji = viewerEmoji,
                uids = reactionViewerUids,
                anchor = reactionViewerAnchor,
                onProfile = { name -> viewingParticipant = name },
                onDismiss = {
                    reactionViewerEmoji = null
                    reactionViewerUids = emptyList()
                    reactionViewerAnchor = null
                }
            )
        }


        // ▶ YouTube player over the room (last child = drawn on top)
        RoomYouTubeOverlay(roomPendingLink) { roomPendingLink = null }

        // ⏰ Out of the room (away too long, kicked or banned): NOTHING of the
        // room is shown any more — only "You are not in this room". Ok closes
        // the tab; open the room again from the list to come back in.
        if (autoLeftRoom) NotInRoomPage(
            room = roomName,
            onClose = onClosedElsewhere,
            onRooms = onOpenRoomList,
            // Rejoin: the flag goes, so the room joins again like a fresh open (the join effect keys on it)
            onRejoin = {
                // A NEW visit, not the old one going on: the entry check runs again,
                // finds my spot gone and posts "has entered" (it was skipped before,
                // because this visit had already been announced once).
                hasAnnouncedEntry = false
                roomPresenceExistedBeforeThisSession = null
                session.presenceVisitId = null
                session.presenceConfirmed = false
                // 🧹 2026-12-02 (miglife): Rejoin starts the chat fresh, like Leave → enter —
                // the lines from before are not shown again, only what comes after this moment
                clearRoomChatForMe()
                session.roomClearedAt = maxOf(session.roomClearedAt, serverNowMs())
                // 🐛 BUG FIX (miglife 2026-12-04, "Close / Rejoin do nothing"): after a kick (or a
                // ban) this visit remembered "removed from the room" FOR EVER — Rejoin cleared
                // "out of the room" but the join and the heartbeat still refused to run, so the
                // card came straight back. A Rejoin is a new visit: that is cleared too, and the
                // moderation doc is read once more — still banned / kicked → its own dialog.
                removedFromRoom = false
                roomClosedElsewhere = false
                showKickDialog = false
                autoLeftRoom = false
                appDb.collection("room_moderation").document(roomName).collection("users")
                    .document(username.lowercase(Locale.getDefault())).get()
                    .addOnSuccessListener { doc ->
                        if (MyFounderPerms.isHiddenFounder && !isMainFounderName(username)) return@addOnSuccessListener
                        val kickedAtMs = doc.getTimestamp("kickedAt")?.toDate()?.time ?: 0L
                        val kickLeftMs = if (kickedAtMs > 0L) kickedAtMs + KICK_MINUTES * 60_000L - System.currentTimeMillis() else 0L
                        when {
                            doc.getBoolean("banned") == true -> {
                                isBanned = true
                                removedFromRoom = true
                                showBanDialog = true
                            }
                            kickLeftMs > 0L -> {
                                removedFromRoom = true
                                kickMinutesLeft = ((kickLeftMs + 59_999L) / 60_000L).toInt().coerceIn(1, KICK_MINUTES)
                                wasBumped = false
                                showKickDialog = true
                            }
                            // an old "kicked" flag (its 30 minutes are over): cleared, so it can't block again
                            doc.getBoolean("kicked") == true -> doc.reference.set(
                                mapOf("kicked" to false, "bumped" to false, "updatedAt" to FieldValue.serverTimestamp()),
                                com.google.firebase.firestore.SetOptions.merge()
                            )
                        }
                    }
            }
        )
    }
}

// ⚠️ "You are not in this room" (design 2+): the whole room is covered — only
// this card. A red "OUT OF THE ROOM" ribbon, a rainbow ring with 🔒 and the
// room's own icon, the room's name in a chip, Close / Rooms › and the reasons.
@Composable
private fun NotInRoomPage(room: String, onClose: () -> Unit, onRooms: () -> Unit, onRejoin: (() -> Unit)? = null) {
    BackHandler { onClose() }
    // the room's icon (its leading emoji, a country flag, else 💬), plain name, chip colours
    var cut = 0
    while (cut < room.length && !room[cut].isLetterOrDigit() && !room[cut].isWhitespace()) cut++
    val lead = room.substring(0, cut).trim()
    val name = room.substring(cut).trim().ifBlank { room.trim() }
    val flag = countryInfoFor(name)?.flag
    val icon = lead.ifBlank { flag ?: "💬" }
    val (chipBg, chipInk, chipLine) = when {
        lead.isNotBlank() -> Triple(Color(0xFFFFF3E3), Color(0xFFB8580A), Color(0xFFF2CFA0))
        flag != null -> Triple(Color(0xFFE3F7EC), Color(0xFF0E7A4A), Color(0xFFA8DFC2))
        else -> Triple(Color(0xFFEEF4FF), Color(0xFF1565D8), Color(0xFFB8D0F0))
    }
    Box(
        Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(listOf(Color(0xFFD6ECFB), Color(0xFFBFE0F7), Color(0xFFE8DEF3))))
            // taps never reach the room underneath
            .pointerInput(Unit) { detectTapGestures { } },
        contentAlignment = Alignment.Center
    ) {
        Box(Modifier.padding(horizontal = 24.dp).fillMaxWidth()) {
            val cardShape = RoundedCornerShape(30.dp)
            Column(
                Modifier
                    .padding(top = 14.dp, bottom = 5.dp)
                    .fillMaxWidth()
                    .mgLip(Color(0xFFB9A8F5), 30.dp, 5.dp)
                    .clip(cardShape)
                    .background(Color.White)
                    .border(2.dp, Color.White, cardShape)
                    .padding(start = 20.dp, end = 20.dp, top = 30.dp, bottom = 20.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                // 🔒 in a rainbow ring, the room's icon on its corner
                Box(Modifier.size(118.dp)) {
                    Box(
                        Modifier
                            .fillMaxSize()
                            .clip(CircleShape)
                            .background(Brush.sweepGradient(listOf(Color(0xFF5AA2FF), Color(0xFF8B5CF6), Color(0xFFFF6FA8), Color(0xFFFFB547), Color(0xFF5AA2FF))))
                            .padding(6.dp)
                            .clip(CircleShape)
                            .background(Brush.radialGradient(listOf(Color.White, Color(0xFFEEF3FF)))),
                        contentAlignment = Alignment.Center
                    ) { Text("🔒", fontSize = 50.sp) }
                    Box(
                        Modifier
                            .align(Alignment.BottomEnd)
                            .size(38.dp)
                            .shadow(4.dp, CircleShape)
                            .clip(CircleShape)
                            .background(Color.White)
                            .border(3.dp, Color.White, CircleShape),
                        contentAlignment = Alignment.Center
                    ) { Text(icon, fontSize = 18.sp) }
                }
                Spacer(Modifier.height(14.dp))
                Text(
                    "You are not in this room",
                    style = androidx.compose.ui.text.TextStyle(
                        brush = Brush.horizontalGradient(listOf(Color(0xFF1565D8), Color(0xFF8B5CF6))),
                        fontSize = 21.sp,
                        fontWeight = FontWeight.Black
                    ),
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center
                )
                Spacer(Modifier.height(10.dp))
                Row(
                    Modifier
                        .padding(bottom = 2.dp)
                        .mgLip(chipLine, 16.dp, 2.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(chipBg)
                        .border(1.5.dp, Color.White, RoundedCornerShape(16.dp))
                        .padding(start = 7.dp, end = 14.dp, top = 5.dp, bottom = 5.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(Modifier.size(24.dp).clip(CircleShape).background(Color.White), contentAlignment = Alignment.Center) {
                        Text(icon, fontSize = 13.sp)
                    }
                    Spacer(Modifier.width(7.dp))
                    Text(name, color = chipInk, fontSize = 14.sp, fontWeight = FontWeight.ExtraBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Spacer(Modifier.height(10.dp))
                Text(
                    "You can't see or join this room's chat now. Open it again from the room list to come back in.",
                    color = Color(0xFF5B6B8C),
                    fontSize = 13.5.sp,
                    lineHeight = 19.sp,
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center
                )
                Spacer(Modifier.height(20.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    val pill = RoundedCornerShape(24.dp)
                    Box(
                        Modifier
                            .weight(1f)
                            .padding(bottom = 3.dp)
                            .height(48.dp)
                            .mgLip(Color(0xFFD5E0EF), 24.dp)
                            .clip(pill)
                            .background(Brush.verticalGradient(listOf(Color.White, Color(0xFFF1F5FB))))
                            .border(1.5.dp, Color(0xFFE1E9F5), pill)
                            .clickable { onClose() },
                        contentAlignment = Alignment.Center
                    ) { Text("Close", color = Color(0xFF5B6B8C), fontSize = 15.sp, fontWeight = FontWeight.Black) }
                    // Rejoin (after an inactivity auto left): the same red-orange pill as the reference
                    if (onRejoin != null) Box(
                        Modifier
                            .weight(1f)
                            .padding(bottom = 3.dp)
                            .height(48.dp)
                            .mgLip(Color(0xFFA82030), 24.dp, 4.dp)
                            .clip(pill)
                            .background(Brush.horizontalGradient(listOf(Color(0xFFFF5A3C), Color(0xFFE8343E))))
                            .background(Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.35f), Color.Transparent), endY = 70f))
                            .border(1.5.dp, Color.White.copy(alpha = 0.85f), pill)
                            .clickable { onRejoin() },
                        contentAlignment = Alignment.Center
                    ) { Text("Rejoin", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Black) }
                    Box(
                        Modifier
                            .weight(1f)
                            .padding(bottom = 3.dp)
                            .height(48.dp)
                            .mgLip(Color(0xFF3F3FB5), 24.dp, 4.dp)
                            .clip(pill)
                            .background(Brush.horizontalGradient(listOf(Color(0xFF3B8CFF), Color(0xFF7B5CFF))))
                            .background(Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.35f), Color.Transparent), endY = 70f))
                            .border(1.5.dp, Color.White.copy(alpha = 0.85f), pill)
                            .clickable { onRooms() },
                        contentAlignment = Alignment.Center
                    ) { Text("Rooms ›", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Black) }
                }
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("⏰ away 2h", "👢 kicked", "🚫 banned").forEach {
                        Text(
                            it, color = Color(0xFF8A9BBC), fontSize = 11.sp, fontWeight = FontWeight.Bold,
                            modifier = Modifier.clip(RoundedCornerShape(10.dp)).background(Color(0xFFF4F7FC)).padding(horizontal = 8.dp, vertical = 3.dp)
                        )
                    }
                }
            }
            // the red "OUT OF THE ROOM" ribbon over the card's top edge
            Text(
                "OUT OF THE ROOM",
                color = Color.White, fontSize = 10.5.sp, fontWeight = FontWeight.Black, letterSpacing = 1.6.sp,
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(bottom = 3.dp)
                    .mgLip(Color(0xFFC94A3A), 14.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(Brush.horizontalGradient(listOf(Color(0xFFFF6B6B), Color(0xFFFF8E53))))
                    .padding(horizontal = 14.dp, vertical = 6.dp)
            )
        }
    }
}

// Lucky User name colour (3 hours, set by the pickBangladeshLuckyUser Cloud Function).
internal val LuckyPink = Color(0xFFFF4FA3)
// 🍀 Lucky User male: orange
internal val LuckyOrange = Color(0xFFFB8C00)
internal val LuckyMaleNames = HashSet<String>()
internal fun luckyColorFor(key: String): Color = if (key in LuckyMaleNames) LuckyOrange else LuckyPink


// ---------------------------------------------------------------------------
// Lucky User announcement card (room chat)
// "🍀 Lucky Bot: Congratulations NAME! You are the Lucky User — pink ID for
//  3 hours, +1 level and 5000 coins added to your account! 🎉"
// ---------------------------------------------------------------------------
// 🎰 Luxury Bet result: finds the line made only of character icons
// (e.g. 👑👑👸👸🐼🐼 — no letters, digits or spaces) and makes it bigger,
// with a taller line so the big icons are not clipped.
private fun enlargeLuxuryBetIconLine(
    src: androidx.compose.ui.text.AnnotatedString
): androidx.compose.ui.text.AnnotatedString {
    val s = src.text
    var start = 0
    while (start < s.length) {
        val nl = s.indexOf('\n', start)
        val end = if (nl < 0) s.length else nl
        val line = s.substring(start, end)
        if (line.isNotBlank() && line.none { it.isLetterOrDigit() || it.isWhitespace() || it == ':' || it == '|' }) {
            return try {
                androidx.compose.ui.text.AnnotatedString.Builder(src).apply {
                    addStyle(SpanStyle(fontSize = (AppAppearance.chatTextSp + 6).sp, letterSpacing = 1.sp), start, end)
                    // room for the bigger round pictures (Luxury Bet result row)
                    addStyle(androidx.compose.ui.text.ParagraphStyle(lineHeight = (AppAppearance.chatTextSp + 16).sp), start, end)
                }.toAnnotatedString()
            } catch (_: Exception) {
                src
            }
        }
        if (nl < 0) break
        start = nl + 1
    }
    return src
}

@Composable
private fun LuckyUserAnnounceCard(text: String, time: String) {
    val winner = Regex("Congratulations (.+?)! You are", RegexOption.IGNORE_CASE)
        .find(text)?.groupValues?.get(1)?.trim().orEmpty()
    val coins = Regex("and (\\d+) coins", RegexOption.IGNORE_CASE)
        .find(text)?.groupValues?.get(1)?.toLongOrNull() ?: 5000L
    // 🍀 Smart Lucky User lines: pink until the next Lucky User, picked by lottery from N chatters
    val tillNext = text.contains("until the next Lucky User", ignoreCase = true)
    val chatters = Regex("from (\\d+) chatters", RegexOption.IGNORE_CASE).find(text)?.groupValues?.get(1)?.toIntOrNull()

    // Gentle shimmer sweeping across the card.
    val shimmer by rememberInfiniteTransition(label = "luckyShimmer").animateFloat(
        initialValue = -0.4f,
        targetValue = 1.4f,
        animationSpec = infiniteRepeatable(tween(2600, easing = LinearEasing), RepeatMode.Restart),
        label = "luckyShimmerPos"
    )
    val shape = RoundedCornerShape(20.dp)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 2.dp, vertical = 2.dp)
            .shadow(8.dp, shape, ambientColor = Color(0xFFFF6FB1), spotColor = Color(0xFFFF6FB1))
            .clip(shape)
            .background(
                Brush.linearGradient(
                    listOf(Color(0xFFE8FFF3), Color(0xFFFFEEF7), Color(0xFFFFF6DC))
                )
            )
            .drawWithContent {
                drawContent()
                val x = size.width * shimmer
                drawRect(
                    brush = Brush.linearGradient(
                        listOf(Color.Transparent, Color.White.copy(alpha = 0.55f), Color.Transparent),
                        start = androidx.compose.ui.geometry.Offset(x - size.width * 0.25f, 0f),
                        end = androidx.compose.ui.geometry.Offset(x + size.width * 0.25f, size.height)
                    )
                )
            }
            .border(
                1.5.dp,
                Brush.linearGradient(listOf(Color(0xFF43C77A), Color(0xFFFF6FB1), Color(0xFFF2B53A))),
                shape
            )
            .padding(horizontal = 14.dp, vertical = 12.dp)
    ) {
        // Header
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("🍀", fontSize = 20.sp)
            Spacer(Modifier.width(6.dp))
            Text(
                "LUCKY USER",
                color = Color(0xFF1E9B5A),
                fontSize = 13.sp,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = 2.sp,
                modifier = Modifier.weight(1f)
            )
            Text("✨🎉✨", fontSize = 14.sp)
        }
        Spacer(Modifier.height(8.dp))
        // Winner
        Text(
            "Congratulations",
            color = Color(0xFF7A6A88),
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold
        )
        Text(
            winner.ifBlank { "Lucky User" },
            color = luckyColorFor(winner.trim().lowercase(Locale.getDefault())),
            fontSize = 24.sp,
            fontWeight = FontWeight.ExtraBold,
            maxLines = 1
        )
        Spacer(Modifier.height(10.dp))
        // Rewards
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            // 🧡 a male Lucky User gets an Orange ID, a female one a Pink ID
            if (luckyColorFor(winner.trim().lowercase(Locale.getDefault())) == LuckyOrange)
                LuckyRewardChip("🧡", if (tillNext) "Orange ID till next" else "Orange ID 3h", LuckyOrange)
            else
                LuckyRewardChip("💗", if (tillNext) "Pink ID till next" else "Pink ID 3h", Color(0xFFFF6FB1))
            LuckyRewardChip("⬆️", "+1 Level", Color(0xFF3B8BF0))
            LuckyRewardChip("🪙", "+" + "%,d".format(coins), Color(0xFFE0A21B))
        }
        if (tillNext) {
            Spacer(Modifier.height(8.dp))
            if (chatters != null && chatters > 0) Text("Picked by lottery from $chatters chatters", color = Color(0xFF7A6A88), fontSize = 12.sp)
            Text("⏳ Next Lucky User: any time!", color = Color(0xFF7A6A88), fontSize = 12.sp)
        }
        Spacer(Modifier.height(6.dp))
        Text(
            time,
            color = Color(0xFF9A8FA6),
            fontSize = 10.sp,
            modifier = Modifier.align(Alignment.End)
        )
    }
}

@Composable
private fun LuckyRewardChip(icon: String, label: String, accent: Color) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .background(Color.White.copy(alpha = 0.85f))
            .border(1.dp, accent.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
            .padding(horizontal = 8.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(icon, fontSize = 13.sp)
        Spacer(Modifier.width(4.dp))
        Text(
            label,
            color = androidx.compose.ui.graphics.lerp(accent, Color(0xFF1A1030), 0.35f),
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold
        )
    }
}


// App-wide memory of each username's role / Style Studio colour / badges /
// Lucky pink, shared by every room. A room that opens (or is slid to) starts
// from here, so names never flash the default blue while it re-checks them.
// ⌨️ BUG FIX (miglife: "cursor auto ashe na"): swiping to another room with the
// keyboard open kept the keyboard up, but the focus stayed in the OLD room's box
// (now off-screen) — the new room showed no cursor and typing went nowhere you
// could see. Now the room that lands on screen takes the cursor itself.
internal object RoomFront {
    // the room on screen ("" = not on a room page) — set by MainActivity
    var room by mutableStateOf("")
    // room → a number that grows each time that room's box should take the cursor
    val focusTicks = androidx.compose.runtime.mutableStateMapOf<String, Int>()
    @Volatile var imeOpen = false
    @Volatile var imeClosedAt = 0L
    // put the cursor in this room's message box and open the keyboard (a reply,
    // a picked command or photo). The box is an Android EditText, so Compose's
    // focusRequester alone did not reliably show the cursor there.
    fun focus(room: String) { focusTicks[room] = (focusTicks[room] ?: 0) + 1 }
    // ⌨️ when you slide (or tap a tab) straight from one room to another while typing,
    // the new room takes the cursor. Only then — entering a room from Chat Rooms, the
    // Lobby or anywhere else never opens the keyboard by itself.
    @Volatile var typingHandoffAt = 0L
    // room → grows each time that room's box should show the cursor WITHOUT the keyboard
    // (entering a room: the cursor blinks in the box, the keyboard opens only on a tap)
    val cursorTicks = androidx.compose.runtime.mutableStateMapOf<String, Int>()
    fun cursor(room: String) { cursorTicks[room] = (cursorTicks[room] ?: 0) + 1 }
    fun switched(prev: String, next: String) {
        // (the keyboard itself must be up: a cursor alone — see cursor() — is not typing)
        if (prev.isNotBlank() && next.isNotBlank() && prev != next && imeOpen) {
            typingHandoffAt = System.currentTimeMillis()
        }
    }
}

@Composable
internal fun RoomFrontFocusWatch(roomName: String) {
    val imeOpen = WindowInsets.ime.getBottom(androidx.compose.ui.platform.LocalDensity.current) > 0
    LaunchedEffect(imeOpen) {
        if (!imeOpen && RoomFront.imeOpen) RoomFront.imeClosedAt = System.currentTimeMillis()
        RoomFront.imeOpen = imeOpen
    }
    val front = RoomFront.room == roomName
    LaunchedEffect(front) {
        if (!front) return@LaunchedEffect
        kotlinx.coroutines.delay(150)
        // only right after sliding here from another room while typing (RoomFront.switched).
        // (It used to also fire when the keyboard had been used anywhere in the last 4–8 s,
        // so just entering a room from Chat Rooms opened the keyboard by itself.)
        if (System.currentTimeMillis() - RoomFront.typingHandoffAt < 1500) {
            RoomFront.focus(roomName)
        } else {
            // ✏️ (miglife: like the video) the cursor waits in the box; no keyboard
            RoomFront.cursor(roomName)
        }
    }
}

internal object RoomProfileCache {
    val roles = HashMap<String, String>()
    // ⚽ Supporter Colours: lowercase name → the team they support right now
    val supporters = HashMap<String, SupporterTeam>()
    val shopColors = HashMap<String, Color>()
    val shopBadges = HashMap<String, List<String>>()
    val luckyUntil = HashMap<String, Long>()

    // 💾 Kept on the phone too (miglife: "entering a room, every ID is blue for a
    // few seconds"): after the app is opened again, everyone's role / Color Shop
    // colour shows AT ONCE from here, and the room's lookups refresh it.
    private const val PREFS = "room_profile_cache_v1"
    private const val MAX_NAMES = 1500
    private const val MAX_AGE_MS = 30L * 24 * 60 * 60 * 1000
    private var loaded = false
    private val savedAt = HashMap<String, Long>()

    fun ensureLoaded(context: android.content.Context) {
        if (loaded) return
        loaded = true
        runCatching {
            val raw = context.getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE).getString("data", null) ?: return
            val obj = org.json.JSONObject(raw)
            val now = System.currentTimeMillis()
            obj.keys().forEach { k ->
                val o = obj.optJSONObject(k) ?: return@forEach
                val at = o.optLong("at", 0L)
                if (now - at > MAX_AGE_MS) return@forEach
                savedAt[k] = at
                o.optString("r", "").takeIf { it.isNotEmpty() }?.let { if (k !in roles) roles[k] = it }
                if (o.has("c") && k !in shopColors) shopColors[k] = Color(o.getLong("c").toInt())
                o.optJSONArray("b")?.let { a -> if (k !in shopBadges) shopBadges[k] = List(a.length()) { i -> a.optString(i) }.filter { it.isNotEmpty() } }
                val lu = o.optLong("l", 0L)
                if (lu > now && k !in luckyUntil) luckyUntil[k] = lu
            }
        }
    }

    /** Saves what is known now (called after a room looked names up). */
    fun save(context: android.content.Context, touched: Collection<String> = emptyList()) {
        runCatching {
            val now = System.currentTimeMillis()
            touched.forEach { savedAt[it] = now }
            val names = (roles.keys + shopColors.keys + shopBadges.keys + luckyUntil.keys).toSet()
                .sortedByDescending { savedAt[it] ?: 0L }.take(MAX_NAMES)
            val obj = org.json.JSONObject()
            names.forEach { k ->
                val o = org.json.JSONObject()
                o.put("at", savedAt[k] ?: now)
                roles[k]?.let { o.put("r", it) }
                shopColors[k]?.let { o.put("c", it.value.toLong().let { v -> (v ushr 32).toInt().toLong() and 0xFFFFFFFFL }) }
                shopBadges[k]?.takeIf { it.isNotEmpty() }?.let { o.put("b", org.json.JSONArray(it)) }
                luckyUntil[k]?.takeIf { it > now }?.let { o.put("l", it) }
                obj.put(k, o)
            }
            context.getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE).edit().putString("data", obj.toString()).apply()
        }
    }
}


// Room chat background: the theme's sky colour, made very light (75% toward
// white) so the chat looks airy. Dark mode keeps its own dark background.
private val RoomSky: Color
    // A plain WHITE chat page (was a pale sky tint); dark mode keeps its own dark background.
    get() = if (AppAppearance.palette.dark) Sky else Color.White


// Room header cards ("managed by", welcome message, "Currently in this room"):
// teal → green gradient with white text; the names of the people in the room
// are shown in black.
// 🌈 The moving rainbow for VIP / miglife names in chat. 🔋 The animation runs
// only while one of their lines is in the last 120 chat lines and the app is
// open — before, it ticked every frame in every room all the time.
@Composable
private fun rememberRainbowShift(chatMessages: List<String>): State<Float> {
    val needed = remember(chatMessages) {
        chatMessages.takeLast(120).any { line ->
            val name = line.substringBefore(":", "").trim().removePrefix("<<").trim()
            name.isNotEmpty() && name.length <= 30 && SpecialColorUsers.has(name)
        }
    }
    if (!needed || !appInForeground) return remember { mutableFloatStateOf(0f) }
    return rememberInfiniteTransition(label = "miglifeRainbow").animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(2400, easing = LinearEasing), RepeatMode.Restart),
        label = "miglifeRainbowShift"
    )
}

// 🎴 Folds a game box until I'm in the game (see the game boxes above):
//  • room opened, not playing → folded at once (only the slim header bar)
//  • I sit down / bet → opens
//  • my game ends → folds again after [graceMs]
// Tapping "+" still opens it by hand (to look, or to !start a table); that
// stays open until my own game state changes.
@Composable
internal fun GameBoxAutoFold(roomKey: String, inGame: Boolean, graceMs: Long = 4_000L, setCollapsed: (Boolean) -> Unit) {
    var first by remember(roomKey) { mutableStateOf(true) }
    LaunchedEffect(roomKey, inGame) {
        when {
            inGame -> setCollapsed(false)
            first -> setCollapsed(true)
            else -> { delay(graceMs); setCollapsed(true) }
        }
        first = false
    }
}

// 👀 A folded game box while a game is running there shows a small red
// "LIVE · Watch" pill in the middle of its header bar — tap it (or "+") to
// open the table and watch. Anyone can watch; only players' boxes open by
// themselves.
@Composable
internal fun GameWatchWrap(collapsed: Boolean, live: Boolean, onWatch: () -> Unit, content: @Composable () -> Unit) {
    Box {
        content()
        if (collapsed && live) {
            Row(
                modifier = Modifier
                    .align(Alignment.Center)
                    .clip(RoundedCornerShape(50))
                    .background(Color(0xFFE53935))
                    .border(1.dp, Color.White.copy(alpha = 0.55f), RoundedCornerShape(50))
                    .clickable(onClick = onWatch)
                    .padding(horizontal = 10.dp, vertical = 3.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(Modifier.size(6.dp).clip(CircleShape).background(Color.White))
                Spacer(Modifier.width(5.dp))
                Text("LIVE · Watch", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1)
            }
        }
    }
}

// Official game rooms get no Entry Effects (see EntryEffectHost call). A chat
// room with a game bot on is NOT a game room — it only pauses them mid-game.
private fun isEntryFxGameRoom(roomName: String, isGameRoomLeftChat: Boolean): Boolean {
    if (isGameRoomLeftChat) return true
    val games = listOf(
        "👻 Luxury Bot Official", LOWCARD_OFFICIAL_ROOM, TEEN_PATTI_OFFICIAL_ROOM, LUDO_OFFICIAL_ROOM,
        CRICKET_OFFICIAL_ROOM, ROYALE_OFFICIAL_ROOM, TN_OFFICIAL_ROOM, TN_FREE_ROOM, LUDO_FREE_ROOM,
        LUXURY_BET_ROOM, TRIVIA_ROOM, NUMBER_GUESS_ROOM, HORSE_RACE_ROOM, LIAR_DICE_ROOM, ROYAL_TREASURE_ROOM
    )
    return games.any { roomName == it || roomName.startsWith("$it #") } || roomName in luxuryBetRoomsForMe()
}

// Chat bar buttons (photo, send, new-messages pill). 📟 Classic: classic orange.
internal val ChatPhotoBrush: Brush
    get() = if (AppAppearance.isClassic) Brush.verticalGradient(listOf(ClassicOrangeTop, ClassicOrangeBottom))
    else Brush.linearGradient(listOf(Color(0xFFFF5F6D), Color(0xFFC13584), Color(0xFF833AB4)))
internal val ChatSendBrush: Brush
    get() = if (AppAppearance.isClassic) Brush.verticalGradient(listOf(ClassicOrangeTop, ClassicOrangeBottom))
    else Brush.linearGradient(listOf(Color(0xFF833AB4), Color(0xFF5B5BF0), Color(0xFF0072FF)))

// 📟 Classic: light grey info boxes with classic's dark-red system text.
private val RoomHeaderBrush: Brush
    get() = if (AppAppearance.isClassic && !AppAppearance.palette.dark)
        Brush.verticalGradient(listOf(Color(0xFFF6F7F9), Color(0xFFECEFF3)))
    else Brush.linearGradient(listOf(Color(0xFF1FA2B8), Color(0xFF2FAE85)))
private val RoomHeaderBorder: Color
    get() = if (AppAppearance.isClassic && !AppAppearance.palette.dark) Color(0xFFC9D2DE) else Color(0xFF1B8F7A)
private val RoomHeaderInk: Color
    get() = if (AppAppearance.isClassic && !AppAppearance.palette.dark) Color(0xFF9A2E14) else Color.White
private val RoomHeaderNames: Color get() = Color.Black


// ---------------------------------------------------------------------------
// /whois popup — profile card
// ---------------------------------------------------------------------------
@Composable
private fun WhoisCard(w: Map<*, *>, onClose: () -> Unit) {
    val fmt = remember { java.text.SimpleDateFormat("dd MMM yyyy", java.util.Locale.getDefault()) }
    val fmtTime = remember { java.text.SimpleDateFormat("dd MMM, hh:mm a", java.util.Locale.getDefault()) }
    val name = w["username"] as? String ?: ""
    val level = (w["level"] as? Number)?.toInt() ?: 1
    val status = (w["status"] as? String ?: "ONLINE").uppercase()
    val (statusText, statusColor) = when (status) {
        "AWAY" -> "Away" to Color(0xFFF2A93B)
        "BUSY" -> "Busy" to Color(0xFFE5484D)
        "OFFLINE", "INVISIBLE" -> "Offline" to Color(0xFF9AA3B2)
        else -> "Online" to Color(0xFF2FBF71)
    }
    val role = (w["role"] as? String ?: "user").replace("_", " ").replaceFirstChar { it.uppercase() }
    val rooms = (w["rooms"] as? List<*>).orEmpty().mapNotNull { it as? String }
    val staff = w["staffView"] == true
    val photo = w["photoUrl"] as? String ?: ""

    androidx.compose.ui.window.Dialog(onDismissRequest = onClose) {
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(Color.White)
        ) {
            // Header: gradient, photo, name, status + level chips
            Box(
                Modifier
                    .fillMaxWidth()
                    .background(
                        if (AppAppearance.isClassic) Brush.verticalGradient(listOf(ClassicBlueTop, ClassicBlueBottom))
                        else Brush.linearGradient(listOf(Color(0xFF1FA2B8), Color(0xFF3B7BF0), Color(0xFF6A4BD8)))
                    )
                    .padding(vertical = 18.dp),
                contentAlignment = Alignment.Center
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Box {
                        ProfileImageCircle(
                            imageUrl = photo,
                            fallbackText = name.take(1).uppercase(),
                            size = 72.dp,
                            borderColor = Color.White
                        )
                        Box(
                            Modifier
                                .align(Alignment.BottomEnd)
                                .size(16.dp)
                                .clip(CircleShape)
                                .background(Color.White)
                                .padding(2.dp)
                                .clip(CircleShape)
                                .background(statusColor)
                        )
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(name, color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold)
                    Spacer(Modifier.height(6.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        WhoisChip("● $statusText", statusColor)
                        WhoisChip("⭐ Level $level", Color(0xFFF2B53A))
                        WhoisChip(role, Color(0xFF8FB8FF))
                    }
                }
            }

            Column(
                Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                (w["statusMessage"] as? String)?.takeIf { it.isNotBlank() }?.let {
                    Text("“$it”", color = Color(0xFF5B6478), fontSize = 13.sp,
                        fontStyle = androidx.compose.ui.text.font.FontStyle.Italic)
                }
                WhoisRow("🌍", "Country", w["country"] as? String ?: "")
                WhoisRow("👤", "Gender", w["gender"] as? String ?: "")
                (w["joinedAt"] as? Number)?.toLong()?.let { WhoisRow("📅", "Joined", fmt.format(java.util.Date(it))) }

                Text("📍 In rooms", color = Color(0xFF5B6478), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                if (rooms.isEmpty()) {
                    Text("Not in any room now", color = Color(0xFF9AA3B2), fontSize = 13.sp)
                } else {
                    Row(
                        Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        rooms.forEach { r ->
                            Box(
                                Modifier
                                    .clip(RoundedCornerShape(50))
                                    .background(Color(0xFFE6F3FB))
                                    .padding(horizontal = 10.dp, vertical = 4.dp)
                            ) { Text(r, color = Color(0xFF17507A), fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 1) }
                        }
                    }
                }

                if (staff) {
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color(0xFFFFF3F3))
                            .border(1.dp, Color(0xFFF6D1D1), RoundedCornerShape(14.dp))
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text("🔒 Founder only", color = Color(0xFFB71C1C), fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
                        WhoisRow("🪙", "Coins", "%,d".format((w["balance"] as? Number)?.toLong() ?: 0L))
                        (w["lastActiveAt"] as? Number)?.toLong()?.let { WhoisRow("🕒", "Last active", fmtTime.format(java.util.Date(it))) }
                        if (w["invisible"] == true) WhoisRow("👻", "Mode", "Invisible")
                        val same = (w["sameDevice"] as? List<*>).orEmpty().mapNotNull { it as? String }
                        WhoisRow("📱", "Same phone", if (same.isEmpty()) "—" else same.joinToString(", "))
                    }
                }

                Box(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Brush.horizontalGradient(listOf(Color(0xFF3B7BF0), Color(0xFF6A4BD8))))
                        .clickable(onClick = onClose)
                        .padding(vertical = 11.dp),
                    contentAlignment = Alignment.Center
                ) { Text("Close", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold) }
            }
        }
    }
}

@Composable
private fun WhoisChip(text: String, color: Color) {
    Box(
        Modifier
            .clip(RoundedCornerShape(50))
            .background(Color.White.copy(alpha = 0.92f))
            .padding(horizontal = 9.dp, vertical = 3.dp)
    ) {
        Text(text, color = androidx.compose.ui.graphics.lerp(color, Color(0xFF14213D), 0.35f), fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1)
    }
}

@Composable
private fun WhoisRow(icon: String, label: String, value: String) {
    if (value.isBlank()) return
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            Modifier.size(26.dp).clip(CircleShape).background(Color(0xFFF1F5FB)),
            contentAlignment = Alignment.Center
        ) { Text(icon, fontSize = 13.sp) }
        Spacer(Modifier.width(10.dp))
        Text(label, color = Color(0xFF7A8499), fontSize = 13.sp, modifier = Modifier.width(84.dp))
        Text(value, color = Color(0xFF1E2A44), fontSize = 14.sp, fontWeight = FontWeight.SemiBold,
            maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
}

// 🌈 Moving rainbow for miglife's name: a repeating band of colours that
// slides sideways as [shift] goes 0 → 1.
internal fun miglifeRainbowBrush(shift: Float): Brush {
    val band = 130f
    val start = shift * band
    return Brush.linearGradient(
        colors = listOf(
            Color(0xFFFF1744), Color(0xFFFF9100), Color(0xFFFFD600), Color(0xFF00C853),
            Color(0xFF00B8D4), Color(0xFF2962FF), Color(0xFFAA00FF), Color(0xFFFF1744)
        ),
        start = Offset(start, 0f),
        end = Offset(start + band, 0f),
        tileMode = androidx.compose.ui.graphics.TileMode.Repeated
    )
}

// Dark theme: a dark text colour on the dark background is made light (see
// darkModeInk in MainActivity.kt). Light themes: unchanged.
internal fun roomInkOnDark(c: Color): Color = darkModeInk(c)

// 🌙 Dark mode: the coloured PARTS of a chat line (bot name, "Bets: King 60000",
// names, links…) each carry their own colour — those are lifted too, so no
// dark-blue / dark-red piece is left on the dark background. Light mode: as is.
internal fun androidx.compose.ui.text.AnnotatedString.darkSafeColors(): androidx.compose.ui.text.AnnotatedString {
    if (!AppAppearance.palette.dark || spanStyles.isEmpty()) return this
    val fixes = spanStyles.mapNotNull { r ->
        val c = r.item.color
        val fixed = darkModeInk(c)
        if (c == Color.Unspecified || fixed == c) null else Triple(fixed, r.start, r.end)
    }
    if (fixes.isEmpty()) return this
    val src = this
    return androidx.compose.ui.text.buildAnnotatedString {
        append(src)   // keeps every style + annotation (links, tappable names)
        fixes.forEach { (c, a, b) -> addStyle(SpanStyle(color = c), a, b) }
    }
}

// 🌈 Rainbow names. style 0 = miglife's original; styles 1-5 = the five
// VIP Subscription animations (one per buyer). Plain colour spans per
// letter, so it works on every Compose version.
//   1 Rainbow Wave   — full rainbow racing the other way, faster
//   2 Neon Flash     — the whole name changes colour together and pulses
//   3 Candy Pastel   — soft pastel rainbow drifting slowly
//   4 Fire & Ice     — warm reds/golds sweeping into cool cyans/blues
//   5 Gold Sparkle   — rainbow letters with a white sparkle running across
//   7 🇧🇩 Bangladesh  — the flag's green ↔ red wave (the "bangladesh" ID)
internal fun androidx.compose.ui.text.AnnotatedString.Builder.appendMiglifeRainbow(name: String, shift: Float, style: Int = 0) {
    val n = name.length.coerceAtLeast(1)
    val twoPi = (2.0 * Math.PI).toFloat()
    name.forEachIndexed { i, ch ->
        val hsv: FloatArray = when (style) {
            1 -> floatArrayOf(((i * 40f) + shift * 720f).mod(360f), 0.90f, 1.00f)
            2 -> {
                val pulse = 0.75f + 0.25f * kotlin.math.sin(shift * twoPi * 4f)
                floatArrayOf((shift * 360f).mod(360f), 0.95f, pulse)
            }
            3 -> floatArrayOf(((i * 55f) - shift * 180f).mod(360f), 0.42f, 1.00f)
            4 -> {
                val t = (kotlin.math.sin((shift + i / n.toFloat() * 0.6f) * twoPi) + 1f) / 2f
                // 0 → warm (hue 15), 1 → cool (hue 200)
                floatArrayOf(15f + t * 185f, 0.90f, 1.00f)
            }
            7 -> {
                // 🇧🇩 Bangladesh: green ↔ red wave along the name. Each letter stays a
                // clean green or red most of the time and switches quickly (no brown in between).
                val t = (shift - i / n.toFloat() * 0.8f).mod(1f)
                val red = t in 0.5f..0.88f
                val fade = when {
                    t in 0.38f..0.5f -> (t - 0.38f) / 0.12f
                    t > 0.88f -> 1f - (t - 0.88f) / 0.12f
                    red -> 1f
                    else -> 0f
                }
                val green = floatArrayOf(0x00 / 255f, 0x8A / 255f, 0x5A / 255f)
                val redC = floatArrayOf(0xF4 / 255f, 0x2A / 255f, 0x41 / 255f)
                val rgb = FloatArray(3) { k -> green[k] + (redC[k] - green[k]) * fade }
                val out = FloatArray(3)
                android.graphics.Color.RGBToHSV((rgb[0] * 255).toInt(), (rgb[1] * 255).toInt(), (rgb[2] * 255).toInt(), out)
                out
            }
            6 -> {
                // 🎂 birthday: pink (hue 335) ↔ gold (hue 40) wave along the name
                val t = (kotlin.math.sin((shift + i / n.toFloat() * 0.8f) * twoPi) + 1f) / 2f
                floatArrayOf((335f + t * 65f).mod(360f), 0.85f, 1.00f)
            }
            5 -> {
                val pos = shift * (n + 4) - 2f
                val near = kotlin.math.abs(i - pos)
                if (near < 0.9f) floatArrayOf(50f, 0.10f, 1.00f)
                else floatArrayOf(((i * 50f) + 40f).mod(360f), 0.80f, 0.95f)
            }
            else -> floatArrayOf(((i * 48f) - shift * 360f).mod(360f), 0.85f, 0.95f)
        }
        val c = Color(android.graphics.Color.HSVToColor(hsv))
        withStyle(SpanStyle(color = c, fontWeight = FontWeight.Bold)) { append(ch) }
    }
}


// 🏏 One Cricket Bot score badge ({6} {4} {OUT} {NOTOUT} {DRS} {0-3}).
// "Sports TV" plates: slanted dark plate, shining gradient frame, coloured
// glow, metallic gradient letters and a moving shine. SIX and OUT pulse,
// SIX twinkles, DRS has a blinking red LIVE dot. Ordinary runs are little
// red cricket balls (0 = dark dot ball).
@Composable
private fun CricketScoreBadge(token: String) {
    val isBall = token.length == 1 && token != "4" && token != "6"
    if (isBall) {
        CricketRunBall(token)
        return
    }
    data class Plate(
        val icon: String, val label: String,
        val frame: List<Color>, val inside: List<Color>, val letters: List<Color>,
        val glow: Color, val striped: Boolean = false, val pulse: Boolean = false
    )
    val plate = when (token) {
        "6" -> Plate("🔥", "SIX!",
            listOf(Color(0xFFFFF59D), Color(0xFFFFB300), Color(0xFFFF6F00), Color(0xFFFFF59D)),
            listOf(Color(0xFF4A148C), Color(0xFF880E4F), Color(0xFF311B92)),
            listOf(Color(0xFFFFF9C4), Color(0xFFFFD54F), Color(0xFFFF8F00)),
            Color(0xFFFFB300), pulse = true)
        "4" -> Plate("⚡", "FOUR!",
            listOf(Color(0xFFE0F7FA), Color(0xFF00E5FF), Color(0xFF2979FF), Color(0xFFE0F7FA)),
            listOf(Color(0xFF0D47A1), Color(0xFF01579B), Color(0xFF002171)),
            listOf(Color.White, Color(0xFF80D8FF), Color(0xFF00B0FF)),
            Color(0xFF00B0FF))
        "OUT" -> Plate("☝", "OUT!",
            listOf(Color(0xFFFFCDD2), Color(0xFFFF1744), Color(0xFFB71C1C), Color(0xFFFFCDD2)),
            listOf(Color(0xFF1A0000), Color(0xFF3B0000)),
            listOf(Color(0xFFFF8A80), Color(0xFFFF5252), Color(0xFFFF1744)),
            Color(0xFFFF1744), striped = true, pulse = true)
        "DUCK" -> Plate("🦆", "DUCK",
            listOf(Color(0xFFFFF9C4), Color(0xFFFFEB3B), Color(0xFFF57F17), Color(0xFFFFF9C4)),
            listOf(Color(0xFF3E2723), Color(0xFF5D4037)),
            listOf(Color(0xFFFFFDE7), Color(0xFFFFEE58), Color(0xFFFFB300)),
            Color(0xFFFFD600), pulse = true)
        "NOTOUT" -> Plate("✔", "NOT OUT",
            listOf(Color(0xFFB9F6CA), Color(0xFF00E676), Color(0xFF00695C), Color(0xFFB9F6CA)),
            listOf(Color(0xFF004D40), Color(0xFF1B5E20)),
            listOf(Color.White, Color(0xFFB9F6CA), Color(0xFF69F0AE)),
            Color(0xFF00E676))
        else -> Plate("", "DRS REVIEW",
            listOf(Color(0xFFEDE7F6), Color(0xFFB388FF), Color(0xFF651FFF), Color(0xFFEDE7F6)),
            listOf(Color(0xFF1A0A3D), Color(0xFF311B92)),
            listOf(Color.White, Color(0xFFEDE7F6), Color(0xFFB388FF)),
            Color(0xFF7C4DFF))
    }
    val slant = remember {
        androidx.compose.foundation.shape.GenericShape { size, _ ->
            val k = size.height * 0.24f
            moveTo(k, 0f); lineTo(size.width, 0f); lineTo(size.width - k, size.height); lineTo(0f, size.height); close()
        }
    }
    val anim = rememberInfiniteTransition(label = "cricketBadge")
    val shine by anim.animateFloat(-0.4f, 1.6f, infiniteRepeatable(tween(1700, easing = LinearEasing)), label = "shine")
    val pulse by anim.animateFloat(1f, 1.07f, infiniteRepeatable(tween(650), androidx.compose.animation.core.RepeatMode.Reverse), label = "pulse")
    val twinkle by anim.animateFloat(0.2f, 1f, infiniteRepeatable(tween(520), androidx.compose.animation.core.RepeatMode.Reverse), label = "twinkle")

    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 2.dp, vertical = 1.5.dp)
            .graphicsLayer {
                if (plate.pulse) { scaleX = pulse; scaleY = pulse }
            }
            .shadow(7.dp, slant, clip = false, ambientColor = plate.glow, spotColor = plate.glow)
            // shining gradient frame …
            .clip(slant)
            .background(Brush.linearGradient(plate.frame))
            .padding(1.5.dp)
            // … around the dark plate
            .clip(slant)
            .background(Brush.linearGradient(plate.inside))
            .drawBehind {
                if (plate.striped) {
                    val step = 6.dp.toPx()
                    var x = -size.height
                    while (x < size.width + size.height) {
                        drawLine(Color(0x22FF1744), Offset(x, size.height), Offset(x + size.height, 0f), strokeWidth = step / 2f)
                        x += step
                    }
                }
                if (token == "DRS") {
                    // TV scan lines
                    var y = 0f
                    while (y < size.height) {
                        drawLine(Color(0x14FFFFFF), Offset(0f, y), Offset(size.width, y), strokeWidth = 1f)
                        y += 3.dp.toPx()
                    }
                }
                drawRect(
                    Brush.verticalGradient(listOf(Color(0x40FFFFFF), Color(0x00FFFFFF)), endY = size.height * 0.5f),
                    size = androidx.compose.ui.geometry.Size(size.width, size.height * 0.5f)
                )
                val cx = size.width * shine
                val w = size.height * 0.4f
                drawPath(
                    androidx.compose.ui.graphics.Path().apply {
                        moveTo(cx, 0f); lineTo(cx + w, 0f); lineTo(cx + w - size.height * 0.5f, size.height); lineTo(cx - size.height * 0.5f, size.height); close()
                    },
                    Color(0x55FFFFFF)
                )
            },
        contentAlignment = Alignment.Center
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            if (token == "DRS") {
                Box(
                    Modifier
                        .size(5.dp)
                        .graphicsLayer { alpha = twinkle }
                        .background(Color(0xFFFF1744), CircleShape)
                )
                Spacer(Modifier.width(3.dp))
            } else if (plate.icon.isNotEmpty()) {
                androidx.compose.material3.Text(plate.icon, fontSize = 9.sp, lineHeight = 10.sp, maxLines = 1)
                Spacer(Modifier.width(2.dp))
            }
            androidx.compose.material3.Text(
                plate.label,
                maxLines = 1,
                softWrap = false,
                style = TextStyle(
                    brush = Brush.verticalGradient(plate.letters),
                    fontSize = 10.sp,
                    lineHeight = 11.sp,
                    fontWeight = FontWeight.Black,
                    fontStyle = androidx.compose.ui.text.font.FontStyle.Italic,
                    letterSpacing = 0.7.sp,
                    shadow = androidx.compose.ui.graphics.Shadow(Color(0x99000000), Offset(0f, 1.5f), 2f)
                )
            )
        }
        if (token == "6") {
            // twinkling sparkle in the corner
            androidx.compose.material3.Text(
                "✦", color = Color.White, fontSize = 7.sp, lineHeight = 7.sp,
                modifier = Modifier.align(Alignment.TopEnd).padding(end = 5.dp).graphicsLayer { alpha = twinkle }
            )
        }
    }
}

// A run (1, 2, 3) as a small red leather cricket ball with a stitched seam;
// a dot ball (0) is dark grey.
@Composable
private fun CricketRunBall(token: String) {
    val dot = token == "0"
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(1.dp)
            .shadow(2.dp, CircleShape, clip = false)
            .clip(CircleShape)
            .background(
                Brush.radialGradient(
                    if (dot) listOf(Color(0xFF90A4AE), Color(0xFF455A64), Color(0xFF263238))
                    else listOf(Color(0xFFFF8A80), Color(0xFFD32F2F), Color(0xFF7F0000))
                )
            )
            .drawBehind {
                // stitched seam: two dashed arcs
                val inset = size.minDimension * 0.16f
                val seam = androidx.compose.ui.graphics.drawscope.Stroke(
                    width = size.minDimension * 0.07f,
                    pathEffect = androidx.compose.ui.graphics.PathEffect.dashPathEffect(floatArrayOf(3f, 3f))
                )
                drawArc(Color(0xCCFFFFFF), -60f, 120f, false, Offset(inset, inset),
                    androidx.compose.ui.geometry.Size(size.width - inset * 2, size.height - inset * 2), style = seam)
                drawArc(Color(0xCCFFFFFF), 120f, 120f, false, Offset(inset, inset),
                    androidx.compose.ui.geometry.Size(size.width - inset * 2, size.height - inset * 2), style = seam)
            },
        contentAlignment = Alignment.Center
    ) {
        Text(token, color = Color.White, fontSize = 10.5.sp, fontWeight = FontWeight.Black, lineHeight = 11.sp, maxLines = 1)
    }
}

// 😀 Reaction emoji that shakes: a quick wiggle (left-right tilt + a small
// pop) every ~2.6 s, and the wiggle restarts right away whenever the count
// changes (shakeKey), so a new reaction catches the eye. Used by the room
// chat and the private chat.
@Composable
internal fun ReactionShakeEmoji(
    emoji: String,
    fontSize: androidx.compose.ui.unit.TextUnit,
    shakeKey: Any? = null
) {
    val shake = rememberInfiniteTransition(label = "reactionShake")
    val angle by shake.animateFloat(
        initialValue = 0f,
        targetValue = 0f,
        animationSpec = infiniteRepeatable(
            androidx.compose.animation.core.keyframes {
                durationMillis = 2600
                0f at 0
                -16f at 70
                14f at 150
                -11f at 230
                8f at 310
                -4f at 390
                0f at 470
            }
        ),
        label = "reactionShakeAngle"
    )
    val pop by shake.animateFloat(
        initialValue = 1f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            androidx.compose.animation.core.keyframes {
                durationMillis = 2600
                1f at 0
                1.18f at 150
                1f at 470
            }
        ),
        label = "reactionShakePop"
    )
    // Extra wiggle when a reaction is added / removed.
    val kick = remember { Animatable(0f) }
    LaunchedEffect(shakeKey) {
        kick.snapTo(0f)
        for (a in listOf(-20f, 18f, -14f, 10f, -5f, 0f)) kick.animateTo(a, tween(60))
    }
    Text(
        emoji,
        fontSize = fontSize,
        lineHeight = fontSize,
        modifier = Modifier.graphicsLayer {
            rotationZ = angle + kick.value
            scaleX = pop
            scaleY = pop
            transformOrigin = androidx.compose.ui.graphics.TransformOrigin(0.5f, 0.9f)
        }
    )
}


// Photo, mic and send buttons in the chat bar are all this size.
internal val ChatBarButtonSize = 29.dp
internal val ChatBarGlyphSize = 16.dp

// ---- Chat bar glyphs (style B). Drawn, not emoji, so they look the same on every phone.
@Composable
internal fun ChatBarPhotoGlyph(modifier: Modifier = Modifier) {
    Canvas(modifier) {
        val u = size.minDimension / 24f
        val dark = Color.Black.copy(alpha = 0.30f)
        drawRoundRect(
            Color.White,
            topLeft = androidx.compose.ui.geometry.Offset(3f * u, 4f * u),
            size = androidx.compose.ui.geometry.Size(18f * u, 16f * u),
            cornerRadius = androidx.compose.ui.geometry.CornerRadius(3.5f * u, 3.5f * u)
        )
        drawCircle(dark, radius = 2f * u, center = androidx.compose.ui.geometry.Offset(9f * u, 9.5f * u))
        val hills = androidx.compose.ui.graphics.Path().apply {
            moveTo(3f * u, 17f * u)
            lineTo(8.5f * u, 11.5f * u)
            lineTo(12.5f * u, 15.5f * u)
            lineTo(15.5f * u, 12.5f * u)
            lineTo(21f * u, 18f * u)
            lineTo(21f * u, 18.5f * u)
            quadraticBezierTo(21f * u, 20f * u, 19.5f * u, 20f * u)
            lineTo(4.5f * u, 20f * u)
            quadraticBezierTo(3f * u, 20f * u, 3f * u, 18.5f * u)
            close()
        }
        drawPath(hills, dark)
    }
}

@Composable
internal fun ChatBarSendGlyph(modifier: Modifier = Modifier) {
    Canvas(modifier) {
        val u = size.minDimension / 24f
        val plane = androidx.compose.ui.graphics.Path().apply {
            moveTo(3.4f * u, 11.1f * u)
            lineTo(19.8f * u, 3.6f * u)
            quadraticBezierTo(21.4f * u, 3.2f * u, 21f * u, 4.8f * u)
            lineTo(13.5f * u, 21.2f * u)
            quadraticBezierTo(12.7f * u, 22.4f * u, 11.8f * u, 21.1f * u)
            lineTo(10.2f * u, 14.8f * u)
            lineTo(3.9f * u, 13.2f * u)
            quadraticBezierTo(2.6f * u, 12.2f * u, 3.4f * u, 11.1f * u)
            close()
        }
        drawPath(plane, Color.White)
        drawLine(
            Color.Black.copy(alpha = 0.18f),
            androidx.compose.ui.geometry.Offset(10.2f * u, 13.8f * u),
            androidx.compose.ui.geometry.Offset(20.4f * u, 4f * u),
            strokeWidth = 1.4f * u, cap = androidx.compose.ui.graphics.StrokeCap.Round
        )
    }
}

@Composable
internal fun ChatBarMicGlyph(modifier: Modifier = Modifier) {
    Canvas(modifier) {
        val u = size.minDimension / 24f
        val stroke = androidx.compose.ui.graphics.drawscope.Stroke(
            width = 2.2f * u, cap = androidx.compose.ui.graphics.StrokeCap.Round
        )
        drawRoundRect(
            Color.White,
            topLeft = androidx.compose.ui.geometry.Offset(8.5f * u, 2.5f * u),
            size = androidx.compose.ui.geometry.Size(7f * u, 12f * u),
            cornerRadius = androidx.compose.ui.geometry.CornerRadius(3.5f * u, 3.5f * u)
        )
        drawArc(
            Color.White, startAngle = 0f, sweepAngle = 180f, useCenter = false,
            topLeft = androidx.compose.ui.geometry.Offset(5.5f * u, 4.5f * u),
            size = androidx.compose.ui.geometry.Size(13f * u, 13f * u),
            style = stroke
        )
        drawLine(Color.White, androidx.compose.ui.geometry.Offset(12f * u, 17.5f * u),
            androidx.compose.ui.geometry.Offset(12f * u, 21f * u), strokeWidth = 2.2f * u,
            cap = androidx.compose.ui.graphics.StrokeCap.Round)
        drawLine(Color.White, androidx.compose.ui.geometry.Offset(8.5f * u, 21f * u),
            androidx.compose.ui.geometry.Offset(15.5f * u, 21f * u), strokeWidth = 2.2f * u,
            cap = androidx.compose.ui.graphics.StrokeCap.Round)
    }
}


// ---- "miglife" is shown as "miGlife" everywhere it appears as a name ----
// Display only: the account's real username stays "miglife" (logins, founder
// checks, lookups and old messages keep working). Links like web.miglife.app
// are left alone.
internal const val MIGLIFE_DISPLAY_NAME = "miGlife"
// 🎰 the mark after a Luxury Bet auto player's name (drawn small + light)
private val LuxuryHouseMarkRegex = Regex(" 🎰(?= (?:placed|has won) )")
private val MiglifeWordRegex = Regex("(?<![A-Za-z0-9_./])miglife(?![A-Za-z0-9_]|\\.[A-Za-z])", RegexOption.IGNORE_CASE)
internal fun brandMiglife(text: String): String =
    if (!text.contains("miglife", ignoreCase = true)) text
    else MiglifeWordRegex.replace(text, MIGLIFE_DISPLAY_NAME)


// ↩ Reply quote / reply bar text: emote codes (";m18", ":)", …) are drawn as
// the emote picture instead of the raw code — same as in the chat itself.
@Composable
internal fun ReplyQuoteEmoteText(text: String, color: Color, fontSize: Int, maxLines: Int) {
    val inline = remember(text) { HashMap<String, InlineTextContent>() }
    val shown = remember(text) {
        inline.clear()
        buildAnnotatedString {
            var from = 0
            var afterEmote = false // only a space between two emotes → no gap
            for (match in EmoteTriggerRegex.findAll(text)) {
                val name = emoteNameForTrigger(match.value) ?: continue
                if (!emoteExists(name)) continue
                val gap = text.substring(from, match.range.first)
                if (!(afterEmote && gap.isNotEmpty() && gap.isBlank())) append(gap)
                val slot = "rq_emote_${inline.size}"
                inline[slot] = InlineTextContent(
                    Placeholder(
                        width = (fontSize + 6).sp,
                        height = (fontSize + 6).sp,
                        placeholderVerticalAlign = PlaceholderVerticalAlign.TextCenter
                    )
                ) { EmotePicture(name, Modifier.fillMaxSize()) }
                appendInlineContent(slot, match.value)
                from = match.range.last + 1
                afterEmote = true
            }
            append(text.substring(from))
        }
    }
    Text(
        text = shown,
        inlineContent = inline,
        color = color,
        fontSize = fontSize.sp,
        maxLines = maxLines,
        overflow = TextOverflow.Ellipsis
    )
}


// One of the three big round-square buttons at the top of the room menu.
@Composable
internal fun RoomMenuBigButton(icon: String, label: String, bg: Long, badge: Int = 0, onClick: () -> Unit) {
    Column(
        modifier = Modifier
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 6.dp, vertical = 2.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box {
            Box(
                modifier = Modifier
                    .size(42.dp)
                    .clip(RoundedCornerShape(13.dp))
                    .background(themedSurface(bg))
                    // 🫧 Glass theme: a glass rim + shine
                    .glassShine(RoundedCornerShape(13.dp)),
                contentAlignment = Alignment.Center
            ) { Text(icon, fontSize = 19.sp) }
            if (badge > 0) {
                Text(
                    text = if (badge > 99) "99+" else "$badge",
                    color = Color.White,
                    fontSize = 8.5.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .offset(x = 5.dp, y = (-4).dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(Color(0xFFE5484D))
                        .padding(horizontal = 5.dp, vertical = 1.dp)
                )
            }
        }
        Spacer(Modifier.height(3.dp))
        Text(label, color = themedInk(0xFF3A4B6B), fontSize = 10.sp, fontWeight = FontWeight.ExtraBold)
    }
}


// ✨ Room menu body (half-page card). What each person sees depends on role:
//   Member     : Info · Favorite · People · Balance · Clear chat · Invite
//   Mod        : + Kick · Mute · Ban · Lock · Silence · Announce
//   Super Mod  : + Broadcast · + Mod · Settings
//   Owner/Admin: + Super Mod (everything)
@Composable
internal fun RoomMenuContent(
    roomName: String,
    peopleCount: Int,
    maxUsers: String,
    isOwner: Boolean,
    isAdmin: Boolean,
    isStaff: Boolean,
    isSuperMod: Boolean,
    isMod: Boolean,
    isFavorite: Boolean,
    canMod: Boolean,
    canKick: Boolean,
    canVoteKick: Boolean,
    canBroadcast: Boolean,
    canAddMod: Boolean,
    canAddSuperMod: Boolean,
    canSettings: Boolean,
    isLocked: Boolean,
    isSilenced: Boolean,
    onInfo: () -> Unit,
    onToggleFavorite: () -> Unit,
    onPeople: () -> Unit,
    onBalance: () -> Unit,
    onClearChat: () -> Unit,
    onKick: () -> Unit,
    onPrefill: (String) -> Unit,
    onCommand: (String) -> Unit,
    onLeave: () -> Unit,
    onCommands: () -> Unit = {}
) {
    // 🛡 the moderation tools live on their own page inside this menu
    var showModTools by remember(roomName) { mutableStateOf(false) }
    if (showModTools && canMod) {
        RoomModerationToolsPage(
            roomName = roomName,
            canKick = canKick, canBroadcast = canBroadcast, canAddMod = canAddMod,
            canAddSuperMod = canAddSuperMod, canSettings = canSettings,
            isLocked = isLocked, isSilenced = isSilenced,
            onBack = { showModTools = false },
            onKick = onKick, onPrefill = onPrefill, onCommand = onCommand, onSettings = onInfo
        )
        return
    }
    val (roleLabel, roleBg, roleFg) = when {
        isOwner -> Triple("★ OWNER", Color(0xFFFFD35A), Color(0xFF5A3B00))
        isAdmin -> Triple("🔰 ADMIN", Color(0xFFFFE4E4), Color(0xFFB91C1C))
        isStaff -> Triple("🔰 STAFF", Color(0xFFFFE4E4), Color(0xFFB91C1C))
        isSuperMod -> Triple("⭐ SUPER MOD", Color(0xFFEFE7FF), Color(0xFF5B2BD6))
        isMod -> Triple("🛡 MOD", Color(0xFFDFF7EA), Color(0xFF15803D))
        else -> Triple("👤 MEMBER", Color(0xFFE3F3FF), Color(0xFF0369A1))
    }
    Column(Modifier.fillMaxWidth()) {
        // Header: room, live count, my role.
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    if (AppAppearance.isClassic) Brush.verticalGradient(listOf(ClassicOrangeTop, ClassicOrangeBottom))
                    else Brush.linearGradient(listOf(Color(0xFF1565D8), Color(0xFF5B5BF0), Color(0xFF833AB4)))
                )
                .padding(horizontal = 12.dp, vertical = 11.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(Color.White.copy(alpha = 0.2f))
                        .border(1.dp, Color.White.copy(alpha = 0.55f), RoundedCornerShape(11.dp)),
                    contentAlignment = Alignment.Center
                ) { Text("🏠", fontSize = 18.sp) }
                Spacer(Modifier.width(9.dp))
                Column(Modifier.weight(1f)) {
                    Text(
                        text = roomName,
                        color = Color.White,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(7.dp).background(Color(0xFF4ADE80), CircleShape))
                        Spacer(Modifier.width(4.dp))
                        Text(
                            text = "$peopleCount" + (if (maxUsers.toIntOrNull() != null) " / $maxUsers" else "") + " here",
                            color = Color(0xFFE6EEFF),
                            fontSize = 10.5.sp
                        )
                    }
                }
            }
            Spacer(Modifier.height(7.dp))
            Text(
                text = roleLabel,
                color = roleFg,
                fontSize = 9.5.sp,
                fontWeight = FontWeight.Black,
                maxLines = 1,
                modifier = Modifier
                    .clip(RoundedCornerShape(20.dp))
                    .background(roleBg)
                    .padding(horizontal = 9.dp, vertical = 3.dp)
            )
        }

        // Three big buttons.
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 9.dp),
            horizontalArrangement = Arrangement.SpaceEvenly
        ) {
            RoomMenuBigButton("ℹ️", "Info", 0xFFE7F0FF, onClick = onInfo)
            RoomMenuBigButton(if (isFavorite) "❤️" else "🤍", "Favorite", 0xFFFFE8EE, onClick = onToggleFavorite)
            RoomMenuBigButton("👥", "People", 0xFFE8F7EF, badge = peopleCount, onClick = onPeople)
        }

        RoomSettingItem("💰", "Check Balance", Color.White, onBalance)
        RoomSettingItem("🧹", "Clear Chat", Color.White, onClearChat)
        // 🤖 busy game rooms: hide every bot line (lines that mention you still show)
        val botPrefsContext = androidx.compose.ui.platform.LocalContext.current
        RoomSettingItem(
            "🤖",
            if (ChatBotPrefs.hideBots) "Bot Messages: Hidden — tap to show" else "Bot Messages: Shown — tap to hide",
            Color.White
        ) { ChatBotPrefs.toggle(botPrefsContext) }
        // 🎁 hide every Gift Shower line on this phone (the gift still goes through)
        RoomSettingItem(
            "🎁",
            if (GiftShowerPrefs.hide) "Gift Showers: Hidden — tap to show" else "Gift Showers: Shown — tap to hide",
            Color.White
        ) { GiftShowerPrefs.toggle(botPrefsContext) }
        RoomSettingItem("📤", "Invite Friend", Color.White) { onPrefill("/invite ") }
        RoomSettingItem("📜", "Commands", Color.White, onCommands)
        if (canVoteKick) RoomSettingItem("👢", "Vote Kick", Color.White, onKick)

        // 🛡 MODERATION — one line that opens the Moderation Tools page.
        if (canMod) RoomSettingItem("🛡", "Moderation Tools", Color.White) { showModTools = true }

        Spacer(Modifier.height(8.dp))
        // Leave — red, on its own.
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp)
                .shadow(5.dp, RoundedCornerShape(14.dp))
                .clip(RoundedCornerShape(14.dp))
                .background(Brush.horizontalGradient(listOf(Color(0xFFFF5F6D), Color(0xFFE5484D))))
                .glassShine(RoundedCornerShape(14.dp))
                .clickable(onClick = onLeave)
                .padding(vertical = 10.dp),
            contentAlignment = Alignment.Center
        ) {
            Text("🚪 Leave Room", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Black)
        }
    }
}


// 🛡 MODERATION TOOLS page (opened from the room menu). Each tool has a short
// line saying what it does; the ones that need a name fill the message box.
@Composable
private fun RoomModerationToolsPage(
    roomName: String,
    canKick: Boolean, canBroadcast: Boolean, canAddMod: Boolean, canAddSuperMod: Boolean, canSettings: Boolean,
    isLocked: Boolean, isSilenced: Boolean,
    onBack: () -> Unit,
    onKick: () -> Unit, onPrefill: (String) -> Unit, onCommand: (String) -> Unit, onSettings: () -> Unit
) {
    androidx.activity.compose.BackHandler(onBack = onBack)
    data class Tool(val icon: String, val title: String, val desc: String, val tint: Long, val act: () -> Unit)
    val people = buildList {
        if (canKick) add(Tool("👢", "Kick", "Remove someone from this room", 0xFFFFE8DC, onKick))
        add(Tool("🔇", "Mute", "Stop someone from typing here", 0xFFFFF1D6) { onPrefill("/mute ") })
        add(Tool("⛔", "Ban", "Block someone from this room", 0xFFFFE0E0) { onPrefill("/ban ") })
    }
    val room = buildList {
        add(Tool("🔒", if (isLocked) "Unlock room" else "Lock room",
            if (isLocked) "Let everyone enter again" else "Nobody new can enter", 0xFFE3EEFF) { onCommand(if (isLocked) "/unlock" else "/lock") })
        add(Tool("🤫", if (isSilenced) "Unsilence" else "Silence",
            if (isSilenced) "Everyone can talk again" else "Only staff can talk", 0xFFEDE7FF) { onCommand(if (isSilenced) "/unsilence" else "/silence") })
        add(Tool("📌", "Announce", "Pin a message on top of the chat", 0xFFE6F7EE) { onPrefill("/announcement ") })
        if (canBroadcast) add(Tool("📢", "Broadcast", "Send a highlighted notice once", 0xFFFFF4D6) { onPrefill("/broadcast ") })
    }
    val team = buildList {
        if (canAddMod) add(Tool("🛡", "Add Mod", "Make someone a moderator", 0xFFE3F3FF) { onPrefill("/mod ") })
        if (canAddSuperMod) add(Tool("⭐", "Add Super Mod", "Make someone a super moderator", 0xFFFFF1CC) { onPrefill("/smod ") })
        if (canSettings) add(Tool("⚙️", "Room Settings", "Name, rules, welcome message…", 0xFFEFF2F6, onSettings))
    }
    Column(Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    if (AppAppearance.isClassic) Brush.verticalGradient(listOf(ClassicOrangeTop, ClassicOrangeBottom))
                    else Brush.linearGradient(listOf(Color(0xFF1565D8), Color(0xFF5B5BF0), Color(0xFF833AB4)))
                )
                .padding(horizontal = 8.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                Modifier.size(30.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.22f)).clickable(onClick = onBack),
                contentAlignment = Alignment.Center
            ) { Text("‹", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold) }
            Spacer(Modifier.width(8.dp))
            Column(Modifier.weight(1f)) {
                Text("🛡 Moderation Tools", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Black, maxLines = 1)
                Text(stripLuxuryGhost(roomName), color = Color.White.copy(alpha = 0.8f), fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        @Composable
        fun section(title: String, tools: List<Tool>) {
            if (tools.isEmpty()) return
            Text(
                title, color = themedInk(0xFF7D8AA5), fontSize = 9.5.sp, fontWeight = FontWeight.Black, letterSpacing = 0.8.sp,
                modifier = Modifier.padding(start = 14.dp, top = 10.dp, bottom = 3.dp)
            )
            tools.forEach { tool ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 8.dp, vertical = 2.dp)
                        .clip(RoundedCornerShape(clsR(14)))
                        .background(themedSurface(0xFFF7F9FC))
                        .clickable { tool.act() }
                        .padding(horizontal = 8.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        Modifier.size(32.dp).clip(RoundedCornerShape(clsR(10))).background(themedSurface(tool.tint)),
                        contentAlignment = Alignment.Center
                    ) { Text(tool.icon, fontSize = 16.sp) }
                    Spacer(Modifier.width(9.dp))
                    Column(Modifier.weight(1f)) {
                        Text(tool.title, color = themedInk(0xFF12233F), fontSize = 13.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                        Text(tool.desc, color = themedInk(0xFF7D8AA5), fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    Text("›", color = themedInk(0xFFA9B4C2), fontSize = 18.sp)
                }
            }
        }
        section("👤 PEOPLE", people)
        section("🏠 ROOM", room)
        section("⭐ TEAM", team)
        Spacer(Modifier.height(10.dp))
    }
}

// 🎁 / 👤 The /gift (/f, /fr, /uf) and "@" name list: a half-width card on the
// left of the chat, as tall as the chat at most (it scrolls), with a title and
// count, ringed round photos (or a colored letter) and compact rows. Same look
// as the web.
private val PickerLetterColors = listOf(
    Color(0xFFFF8A65) to Color(0xFFF4511E), Color(0xFF4FC3F7) to Color(0xFF0288D1),
    Color(0xFF81C784) to Color(0xFF388E3C), Color(0xFFBA68C8) to Color(0xFF7B1FA2),
    Color(0xFFFFD54F) to Color(0xFFF9A825), Color(0xFFF06292) to Color(0xFFC2185B),
    Color(0xFF4DB6AC) to Color(0xFF00796B), Color(0xFF7986CB) to Color(0xFF303F9F),
)

// 🫧 The room menu / Participants cards: in the Glass theme clear frosted glass
// (like the "Mention a user" list) with a bright rim; otherwise the old card.
internal fun Modifier.roomGlassPanel(shape: androidx.compose.ui.graphics.Shape, solid: Color? = null): Modifier =
    if (glassUiOn()) this
        .shadow(8.dp, shape, ambientColor = Color(0xFF2850A0), spotColor = Color(0xFF2850A0))
        .clip(shape)
        .background(Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.80f), Color(0xFFEAF3FF).copy(alpha = 0.66f), Color(0xFFFCEFF7).copy(alpha = 0.70f))))
        .border(1.5.dp, Color.White.copy(alpha = 0.95f), shape)
    else this
        .shadow(14.dp, shape)
        .clip(shape)
        .background(solid ?: MigCardSurface)

@Composable
private fun RoomFeelPickerCard(feels: List<FeelK>, onPick: (FeelK) -> Unit, modifier: Modifier = Modifier) {
    val shape = RoundedCornerShape(16.dp)
    val glassPick = glassUiOn() && !AppAppearance.palette.dark
    Column(
        if (glassPick) modifier.roomGlassPanel(shape)
        else modifier.shadow(10.dp, shape, clip = false).clip(shape).background(MigCardSurface).border(1.dp, themedSurface(0xFFD9E4F2), shape)
    ) {
        Row(
            Modifier.fillMaxWidth()
                .background(Brush.horizontalGradient(listOf(themedSurface(0xFFEFF5FF), themedSurface(0xFFF5F0FF))))
                .padding(horizontal = 10.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("💭 Pick a feeling · 5 coins", color = themedInk(0xFF0B1F3A), fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
            Text(
                "${feels.size}", color = themedInk(0xFF4A5A78), fontSize = 10.sp, fontWeight = FontWeight.Bold,
                modifier = Modifier.clip(RoundedCornerShape(50)).background(themedSurface(0xFFE8EEF8)).padding(horizontal = 6.dp, vertical = 1.dp)
            )
        }
        androidx.compose.foundation.lazy.LazyColumn(Modifier.fillMaxWidth(), contentPadding = PaddingValues(vertical = 4.dp)) {
            items(feels.size, key = { feels[it].id }) { i ->
                val f = feels[i]
                Row(
                    Modifier.fillMaxWidth().clickable { onPick(f) }.padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(Modifier.size(32.dp).clip(CircleShape).background(themedSurface(0xFFEFF4FB)), contentAlignment = Alignment.Center) {
                        if (f.imageUrl.isNotBlank()) AsyncImage(model = f.imageUrl, contentDescription = f.label, contentScale = ContentScale.Fit, modifier = Modifier.size(26.dp))
                        else Text(f.emoji, fontSize = 18.sp)
                    }
                    Spacer(Modifier.width(8.dp))
                    Text(f.label, color = themedInk(0xFF0B1F3A), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                    Text(f.category, color = themedInk(0xFF8A97A8), fontSize = 10.5.sp, maxLines = 1)
                }
            }
        }
    }
}

@Composable
private fun RoomNamePickerCard(
    title: String,
    names: List<String>,
    photos: Map<String, String>,
    showEveryone: Boolean,
    isMention: Boolean,
    onEveryone: () -> Unit,
    onPick: (String) -> Unit,
    modifier: Modifier = Modifier,
    everyoneEmoji: String = "🎁",
    everyoneTitle: String = "Everyone",
    everyoneSub: String = "Gift Shower · /gift all"
) {
    val shape = RoundedCornerShape(16.dp)
    // 🫧 Glass theme: a clear glass card like the web (white → pale blue → pale
    // pink, bright rim); other themes keep the white card.
    val glassPick = glassUiOn() && !AppAppearance.palette.dark
    Column(
        if (glassPick) modifier.roomGlassPanel(shape)
        else modifier
            .shadow(10.dp, shape, clip = false)
            .clip(shape)
            .background(MigCardSurface)
            .border(1.dp, themedSurface(0xFFD9E4F2), shape)
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .background(
                    if (glassPick) Brush.horizontalGradient(listOf(Color.White.copy(alpha = 0.45f), Color(0xFFFDF3F9).copy(alpha = 0.35f)))
                    else Brush.horizontalGradient(listOf(themedSurface(0xFFF5F8FD), themedSurface(0xFFFDF3F9)))
                )
                .padding(horizontal = 10.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                title, color = themedInk(0xFF0B1F3A), fontSize = 12.sp, fontWeight = FontWeight.ExtraBold,
                maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f)
            )
            Text(
                "${names.size}", color = themedInk(0xFF4A5A78), fontSize = 10.sp, fontWeight = FontWeight.Bold,
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(themedSurface(0xFFE8EEF8))
                    .padding(horizontal = 6.dp, vertical = 1.dp)
            )
        }
        Column(
            Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(vertical = 4.dp)
        ) {
            if (showEveryone) {
                Row(
                    Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 6.dp, vertical = 2.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Brush.horizontalGradient(listOf(Color(0xFFFFE3F1), Color(0xFFFFF4E5))))
                        .clickable { onEveryone() }
                        .padding(horizontal = 8.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(Brush.linearGradient(listOf(Color(0xFFFF5FA8), Color(0xFFFF2D95)))),
                        contentAlignment = Alignment.Center
                    ) { Text(everyoneEmoji, fontSize = 18.sp) }
                    Spacer(Modifier.width(8.dp))
                    Column(Modifier.weight(1f)) {
                        Text(everyoneTitle, color = Color(0xFFC2185B), fontSize = 15.sp, fontWeight = FontWeight.Bold)
                        Text(everyoneSub, color = Color(0xFF8A5A75), fontSize = 10.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            names.forEach { name ->
                Row(
                    Modifier
                        .fillMaxWidth()
                        .clickable { onPick(name) }
                        .padding(horizontal = 10.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // round photo (or a colored letter) inside a gradient ring
                    Box(
                        Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(Brush.linearGradient(listOf(Color(0xFFFF9D2E), Color(0xFFFF4F9A), Color(0xFF7B4DE0))))
                            .padding(2.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        val url = photos[name].orEmpty()
                        if (url.isNotBlank()) {
                            ProfileImageCircle(imageUrl = url, fallbackText = name.take(1).uppercase(), size = 30.dp, borderColor = Color.White)
                        } else {
                            val (c1, c2) = PickerLetterColors[(name.hashCode() and 0x7fffffff) % PickerLetterColors.size]
                            Box(
                                Modifier
                                    .fillMaxSize()
                                    .clip(CircleShape)
                                    .border(2.dp, Color.White, CircleShape)
                                    .background(Brush.linearGradient(listOf(c1, c2))),
                                contentAlignment = Alignment.Center
                            ) { Text(name.take(1).uppercase(), color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.ExtraBold) }
                        }
                    }
                    Spacer(Modifier.width(8.dp))
                    Text(
                        if (isMention) "@$name" else name,
                        color = themedInk(0xFF0B1F3A), fontSize = 15.sp, fontWeight = FontWeight.SemiBold,
                        maxLines = 1, overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

// ⬇ "N new messages" pill over the bottom of the chat (shown while scrolled up).
@Composable
internal fun NewMessagesPill(count: Int, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Box(
        modifier = modifier
            .padding(bottom = 10.dp)
            .shadow(6.dp, RoundedCornerShape(50))
            .background(
                ChatSendBrush,
                RoundedCornerShape(50)
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 7.dp)
    ) {
        Text(
            "⬇ $count new message${if (count == 1) "" else "s"}",
            color = Color.White,
            fontSize = 13.sp,
            fontWeight = FontWeight.Bold
        )
    }
}


// 👥 Participants card next to the room menu (kept outside FullRoomPage so that
// function stays small enough to compile). White card; each name: coloured
// avatar with a green "here" dot, a small gold ★ for the room owner.
@Composable
internal fun RoomParticipantsPanel(
    title: String,
    subtitle: String?,
    names: List<String>,
    colorFor: (String) -> Color,
    isOwnerName: (String) -> Boolean,
    badgeFor: (String) -> String = { "" },
    // ⚽ Supporter Colours: the team badge after the name
    teamFor: (String) -> SupporterTeam? = { null },
    onPick: (String) -> Unit
) {
    Column(
        modifier = Modifier
            .padding(start = 8.dp, bottom = 8.dp)
            .wrapContentWidth()
            .widthIn(min = 150.dp, max = 220.dp)
            .heightIn(max = 560.dp)
            .roomGlassPanel(RoundedCornerShape(28.dp), solid = Color.White)
            .verticalScroll(rememberScrollState())
            .clickable { }
    ) {
        Text(
            text = title,
            color = Color(0xFF0B1F3A),
            fontSize = 13.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(start = 14.dp, top = 14.dp, end = 14.dp, bottom = if (subtitle != null) 2.dp else 12.dp)
        )
        if (subtitle != null) {
            Text(
                text = subtitle,
                color = Color(0xFF6B7A99),
                fontSize = 11.sp,
                modifier = Modifier.padding(start = 14.dp, end = 14.dp, bottom = 10.dp)
            )
        }
        names.forEach { name ->
            val nameColor = colorFor(name)
            // very light name colours (admin yellow, staff neon green, cyan…)
            // a little darker, so they read on the white card
            val nameInk = if (nameColor.luminance() > 0.6f)
                androidx.compose.ui.graphics.lerp(nameColor, Color.Black, 0.35f) else nameColor
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 2.5.dp)
                    .clip(RoundedCornerShape(14.dp))
                    // 🫧 Glass: each person on a clear glass row
                    .background(if (glassUiOn()) Color.White.copy(alpha = 0.45f) else Color(0xFFF1F4F8))
                    .glassShine(RoundedCornerShape(14.dp), 1.dp)
                    .clickable { onPick(name) }
                    .padding(horizontal = 8.dp, vertical = 7.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box {
                    Box(
                        modifier = Modifier
                            .size(26.dp)
                            .background(nameColor, CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = name.firstOrNull()?.uppercase() ?: "U",
                            color = Color.White,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    Box(
                        Modifier
                            .align(Alignment.BottomEnd)
                            .size(9.dp)
                            .background(Color(0xFF4ADE80), CircleShape)
                            .border(1.5.dp, Color.White, CircleShape)
                    )
                }
                Spacer(Modifier.width(7.dp))
                Text(
                    text = brandMiglife(name),
                    color = nameInk,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false)
                )
                // 🪙 G3 role coin (A / S / MT / CR / M)
                badgeFor(name).trim().takeIf { it.isNotEmpty() }?.let { b ->
                    Spacer(Modifier.width(4.dp))
                    G3BadgeFor(b, G3_BADGE_SIZE)
                }
                teamFor(name)?.let { team ->
                    Spacer(Modifier.width(4.dp))
                    SupporterBadge(team, fontSize = 9f)
                }
                if (isOwnerName(name)) {
                    // Room owner: a small classic gold star.
                    Spacer(Modifier.width(4.dp))
                    Text("★", color = Color(0xFFFFC83D), fontSize = 13.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        Spacer(Modifier.height(8.dp))
    }
}

// Badge pictures inside chat lines. Plain AsyncImage (shows a memory-cached
// picture instantly, so badges don't blink when a line is redrawn); a picture
// that fails to load (deleted / bad link) is remembered and shown as its emoji
// instead of a blank gap.
private val BadgeImageFailedUrls = androidx.compose.runtime.mutableStateMapOf<String, Boolean>()

@Composable
private fun InlineBadgeImage(url: String, emoji: String, description: String) {
    // 🪙 G3: role badges (A / S / MT / CR / M) are letter coins; any other
    // picture sits in the silver ring. A picture that fails → its emoji.
    val failed = BadgeImageFailedUrls[url] == true
    G3BadgeFill(emoji, if (failed) null else url, description) { BadgeImageFailedUrls[url] = true }
}

@Composable
private fun BadgeEmojiFallback(emoji: String) {
    // 🪙 G3: same size as a picture badge (the box is 1.5 × the text)
    G3BadgeFill(emoji, null)
}


/**
 * This phone's own id in room_presence ("deviceId"). One ID is in a room from
 * ONE place only: entering from another phone / the web closes the room on
 * the old one ("has left"), then "has entered" (the web does the same).
 */
internal fun roomDeviceId(context: android.content.Context): String {
    val prefs = context.applicationContext.getSharedPreferences("migwith_room_resume", android.content.Context.MODE_PRIVATE)
    prefs.getString("room_device_id", null)?.takeIf { it.isNotBlank() }?.let { return it }
    val id = "app_" + java.util.UUID.randomUUID().toString().replace("-", "").take(16)
    prefs.edit().putString("room_device_id", id).apply()
    return id
}


/** 🌍 Country Representative (any of the ways the role is saved). */
internal fun isCountryRepRole(role: String?): Boolean =
    role?.trim()?.lowercase(Locale.getDefault())?.replace('-', '_')?.replace(' ', '_') in
            setOf("country_representative", "countryrep", "country_rep")


// 🏪 adds the Merchant badge right after the role badge (if any), before the
// Color Shop badges — once only.
private val ROLE_BADGE_SET = setOf("💼", "🛒", "🛠️", "⚙️", "✨", "🏛️", "🌍")
internal fun withMerchantBadge(badges: List<String>): List<String> {
    // 🚫 a Mentor (💼) is never a Merchant — no 🛒 next to a Mentor badge
    if ("💼" in badges) return badges.filter { it != "🛒" }
    if ("🛒" in badges) return badges
    val roleCount = badges.count { it in ROLE_BADGE_SET }
    return badges.take(roleCount) + "🛒" + badges.drop(roleCount)
}


// =============================================================================
// ⋮ ROOM MENU (reference look): a small list above the ⋮ button, line icons,
// then Participants (from the right) and Kick user (from the bottom).
// Clear glass in the Glass theme (roomGlassPanel).
// =============================================================================
// The room menu, Participants and Kick user: a SOLID card (see-through glass made the
// names hard to read). 🫧 Glass theme → the Lobby's own sky (blue → pale → pink) with a
// white rim; other themes → a white card (dark card in a dark theme).
internal fun Modifier.roomWhiteCard(shape: androidx.compose.ui.graphics.Shape): Modifier {
    // 🫧 6D: stacked depth layers under the menu card (light theme), then the soft shadow
    val base = this.stackedDepth(16.dp, Color(0xFF2850A0).copy(alpha = 0.28f))
        .shadow(8.dp, shape, ambientColor = Color(0xFF2850A0), spotColor = Color(0xFF2850A0)).clip(shape)
    return when {
        AppAppearance.palette.dark -> base.background(MigCardSurface)
            .border(1.dp, Color.White.copy(alpha = 0.08f), shape)
        glassUiOn() -> base.drawBehind { drawLobbySky() }
            .border(1.5.dp, Color.White.copy(alpha = 0.92f), shape)
        else -> base.background(Color.White).border(1.dp, Color(0xFFE3ECF7), shape)
    }
}

internal enum class RoomMenuIcon { INFO, HEART, HEART_ON, CLEAR, WALLET, PEOPLE, KICK, LEAVE }

@Composable
private fun RoomMenuLineIcon(icon: RoomMenuIcon, tint: Color) {
    Canvas(Modifier.size(18.dp)) {
        val u = size.minDimension / 24f
        val st = Stroke(width = 1.8f * u, cap = androidx.compose.ui.graphics.StrokeCap.Round, join = androidx.compose.ui.graphics.StrokeJoin.Round)
        fun p(block: androidx.compose.ui.graphics.Path.() -> Unit) = androidx.compose.ui.graphics.Path().apply(block)
        fun o(x: Float, y: Float) = Offset(x * u, y * u)
        when (icon) {
            RoomMenuIcon.INFO -> {
                drawCircle(tint, 9f * u, o(12f, 12f), style = st)
                drawLine(tint, o(12f, 11f), o(12f, 17f), st.width, androidx.compose.ui.graphics.StrokeCap.Round)
                drawCircle(tint, 1.1f * u, o(12f, 7.6f))
            }
            RoomMenuIcon.HEART, RoomMenuIcon.HEART_ON -> {
                val heart = p {
                    moveTo(12f * u, 20f * u)
                    cubicTo(12f * u, 20f * u, 4f * u, 15f * u, 4f * u, 9.5f * u)
                    cubicTo(4f * u, 6.5f * u, 6.3f * u, 4.5f * u, 8.6f * u, 4.5f * u)
                    cubicTo(10.1f * u, 4.5f * u, 11.3f * u, 5.3f * u, 12f * u, 6.6f * u)
                    cubicTo(12.7f * u, 5.3f * u, 13.9f * u, 4.5f * u, 15.4f * u, 4.5f * u)
                    cubicTo(17.7f * u, 4.5f * u, 20f * u, 6.5f * u, 20f * u, 9.5f * u)
                    cubicTo(20f * u, 15f * u, 12f * u, 20f * u, 12f * u, 20f * u)
                    close()
                }
                if (icon == RoomMenuIcon.HEART_ON) drawPath(heart, Color(0xFFE5484D))
                else drawPath(heart, tint, style = st)
            }
            RoomMenuIcon.CLEAR -> {
                drawPath(p {
                    moveTo(14.5f * u, 4.5f * u); lineTo(19.5f * u, 9.5f * u); lineTo(11f * u, 18f * u)
                    lineTo(6f * u, 13f * u); close()
                }, tint, style = st)
                drawLine(tint, o(9f, 10f), o(14f, 15f), st.width, androidx.compose.ui.graphics.StrokeCap.Round)
                drawLine(tint, o(4f, 20f), o(11f, 20f), st.width, androidx.compose.ui.graphics.StrokeCap.Round)
            }
            RoomMenuIcon.WALLET -> {
                drawRoundRect(tint, o(3.5f, 6.5f), androidx.compose.ui.geometry.Size(17f * u, 13f * u),
                    androidx.compose.ui.geometry.CornerRadius(2.5f * u), style = st)
                drawLine(tint, o(3.5f, 10f), o(20.5f, 10f), st.width)
                drawLine(tint, o(16f, 14.5f), o(17.5f, 14.5f), st.width, androidx.compose.ui.graphics.StrokeCap.Round)
                drawPath(p { moveTo(7f * u, 6.5f * u); lineTo(15f * u, 3.5f * u); lineTo(16f * u, 6.5f * u) }, tint, style = st)
            }
            RoomMenuIcon.PEOPLE -> {
                drawCircle(tint, 3f * u, o(9f, 8.5f), style = st)
                drawPath(p {
                    moveTo(3.5f * u, 19f * u)
                    cubicTo(4.1f * u, 16f * u, 6.3f * u, 14.5f * u, 9f * u, 14.5f * u)
                    cubicTo(11.7f * u, 14.5f * u, 13.9f * u, 16f * u, 14.5f * u, 19f * u)
                }, tint, style = st)
                drawCircle(tint, 2.4f * u, o(16.5f, 9f), style = st)
                drawPath(p {
                    moveTo(15.5f * u, 14.3f * u)
                    cubicTo(17.9f * u, 14.1f * u, 19.9f * u, 15.4f * u, 20.5f * u, 18.2f * u)
                }, tint, style = st)
            }
            RoomMenuIcon.KICK -> {
                drawPath(p {
                    moveTo(8f * u, 4f * u); lineTo(8f * u, 12.5f * u)
                    cubicTo(8f * u, 13.5f * u, 8.5f * u, 14.3f * u, 9.4f * u, 14.7f * u)
                    lineTo(16f * u, 18f * u); lineTo(19.5f * u, 18f * u)
                    cubicTo(20.3f * u, 18f * u, 20.5f * u, 17f * u, 19.8f * u, 16.6f * u)
                    lineTo(14f * u, 13f * u); lineTo(14f * u, 4f * u)
                }, tint, style = st)
                drawLine(tint, o(8f, 8f), o(14f, 8f), st.width)
                drawLine(tint, o(3.5f, 20.5f), o(20.5f, 20.5f), st.width, androidx.compose.ui.graphics.StrokeCap.Round)
            }
            RoomMenuIcon.LEAVE -> {
                drawPath(p {
                    moveTo(10f * u, 4f * u); lineTo(6f * u, 4f * u)
                    quadraticBezierTo(4f * u, 4f * u, 4f * u, 6f * u); lineTo(4f * u, 18f * u)
                    quadraticBezierTo(4f * u, 20f * u, 6f * u, 20f * u); lineTo(10f * u, 20f * u)
                }, tint, style = st)
                drawPath(p { moveTo(14f * u, 8f * u); lineTo(18f * u, 12f * u); lineTo(14f * u, 16f * u) }, tint, style = st)
                drawLine(tint, o(18f, 12f), o(9f, 12f), st.width, androidx.compose.ui.graphics.StrokeCap.Round)
            }
        }
    }
}

@Composable
internal fun RoomMiniMenu(
    isFavorite: Boolean,
    onDismiss: () -> Unit,
    onInfo: () -> Unit,
    onToggleFavorite: () -> Unit,
    onClearChat: () -> Unit,
    onBalance: () -> Unit,
    onPeople: () -> Unit,
    onKick: () -> Unit,
    onLeave: () -> Unit,
    onFeel: () -> Unit = {},
    onSound: () -> Unit = {}
) {
    val ink = if (AppAppearance.palette.dark) Color(0xFFE8EEF9) else Color(0xFF1E2A3B)
    val iconInk = if (AppAppearance.palette.dark) Color(0xFFAEBBD6) else Color(0xFF3A4658)
    val shape = RoundedCornerShape(18.dp)
    Box(
        modifier = Modifier
            .fillMaxSize()
            .clickable(
                interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                indication = null
            ) { onDismiss() },
        contentAlignment = Alignment.BottomStart
    ) {
        Column(
            modifier = Modifier
                .navigationBarsPadding()
                .imePadding()
                .padding(start = 8.dp, bottom = 58.dp)
                .width(196.dp)
                .roomWhiteCard(shape)
                .clickable(
                    interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                    indication = null
                ) { }
                .padding(vertical = 6.dp)
        ) {
            // 🎁 "Hide Gift Showers" — the same switch as the Settings list
            val giftPrefsContext = androidx.compose.ui.platform.LocalContext.current
            val items = listOf(
                Triple(RoomMenuIcon.INFO, "Room Info", onInfo),
                Triple(if (isFavorite) RoomMenuIcon.HEART_ON else RoomMenuIcon.HEART, if (isFavorite) "Remove favorite" else "Add as favorite", onToggleFavorite),
                Triple(RoomMenuIcon.CLEAR, "Clear Chat", onClearChat),
                Triple(
                    RoomMenuIcon.INFO,
                    if (GiftShowerPrefs.hide) "Show Gift Showers" else "Hide Gift Showers",
                    { GiftShowerPrefs.toggle(giftPrefsContext) }
                ),
                Triple(RoomMenuIcon.WALLET, "Check Balance", onBalance),
                Triple(RoomMenuIcon.HEART, "💭 FeelMig", onFeel),
                Triple(RoomMenuIcon.INFO, "🔊 SoundMig", onSound),
                Triple(
                    RoomMenuIcon.INFO,
                    if (RoomSound.muted(giftPrefsContext)) "🔊 Sounds On" else "🔇 Sounds Off",
                    { RoomSound.setMuted(giftPrefsContext, !RoomSound.muted(giftPrefsContext)); onDismiss() }
                ),
                Triple(RoomMenuIcon.PEOPLE, "Participants", onPeople),
                Triple(RoomMenuIcon.KICK, "Kick User", onKick),
                Triple(RoomMenuIcon.LEAVE, "Leave Room", onLeave)
            )
            items.forEach { (icon, label, act) ->
                // 🫧 each item is its own 6D button: a light tile with stacked depth under it
                val itemShape = RoundedCornerShape(12.dp)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 8.dp, vertical = 3.dp)
                        .stackedDepth(12.dp, Color(0xFF2850A0).copy(alpha = 0.36f))   // deeper 6D (style 2)
                        .clip(itemShape)
                        .background(Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.95f), Color.White.copy(alpha = 0.7f))))
                        .clickable { act() }
                        .padding(horizontal = 12.dp, vertical = 9.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    RoomMenuLineIcon(icon, iconInk)
                    Spacer(Modifier.width(12.dp))
                    Text(label, color = ink, fontSize = 14.sp, maxLines = 1)
                }
            }
        }
    }
}

@Composable
internal fun RoomParticipantsDrawer(
    names: List<String>,
    myName: String,
    canKick: Boolean,
    colorFor: (String) -> Color,
    badgeFor: (String) -> String = { "" },
    badgeImageFor: (String) -> String? = { null },
    onDismiss: () -> Unit,
    onProfile: (String) -> Unit,
    onMention: (String) -> Unit,
    onKick: (String) -> Unit,
    // 👋 out of the room, but they may come straight back in
    onBump: (String) -> Unit = {}
) {
    val soft = if (AppAppearance.palette.dark) Color(0xFFAEBBD6) else Color(0xFF8A96AB)
    var menuFor by remember { mutableStateOf<String?>(null) }
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.25f))
            .clickable(
                interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                indication = null
            ) { onDismiss() },
        contentAlignment = Alignment.CenterEnd
    ) {
        // 🤍 P3 (2026-11): a plain white list with every other row softly grey, so each
        // name reads clearly (the green glass with light spots made some names fade)
        val drawerShape = RoundedCornerShape(topStart = 18.dp, bottomStart = 18.dp)
        val darkList = AppAppearance.palette.dark
        Column(
            modifier = Modifier
                .fillMaxHeight()
                .fillMaxWidth(0.54f)
                .then(
                    if (darkList) Modifier.roomWhiteCard(drawerShape)
                    else Modifier
                        .shadow(10.dp, drawerShape)
                        .clip(drawerShape)
                        .background(Color.White)
                        .border(1.dp, Color(0xFFE3E9F2), drawerShape)
                )
                .clickable(
                    interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                    indication = null
                ) { }
                .navigationBarsPadding()
        ) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(start = 14.dp, end = 10.dp, top = 12.dp, bottom = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Room Participants", color = soft, fontSize = 12.sp, modifier = Modifier.weight(1f))
                Text("⤢", color = soft, fontSize = 15.sp, modifier = Modifier.clickable { onDismiss() }.padding(4.dp))
            }
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState())) {
                names.forEachIndexed { rowIndex, name ->
                    val me = name.equals(myName, ignoreCase = true)
                    Box {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(if (!darkList && rowIndex % 2 == 1) Color(0xFFF4F7FB) else Color.Transparent)
                                .clickable { onProfile(name) }
                                .padding(start = 14.dp, end = 8.dp, top = 9.dp, bottom = 9.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    name,
                                    color = colorFor(name).let { c -> if (darkList) c else participantReadable(c) },
                                    fontSize = 13.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f, fill = false)
                                )
                                // 🪙 G3 badges: role coins + Style Studio badges
                                badgeFor(name).split(' ').filter { it.isNotBlank() }.take(4).forEach { b ->
                                    Spacer(Modifier.width(4.dp))
                                    G3BadgeFor(b, G3_BADGE_SIZE, badgeImageFor(b))
                                }
                            }
                            Text(
                                "•••",
                                color = soft,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Black,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .clickable { menuFor = name }
                                    .padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                        androidx.compose.material3.DropdownMenu(
                            expanded = menuFor == name,
                            onDismissRequest = { menuFor = null },
                            offset = androidx.compose.ui.unit.DpOffset(60.dp, 0.dp)
                        ) {
                            androidx.compose.material3.DropdownMenuItem(
                                text = { Text("👤 View Profile") },
                                onClick = { menuFor = null; onProfile(name) }
                            )
                            if (!me) {
                                androidx.compose.material3.DropdownMenuItem(
                                    text = { Text("@ Mention") },
                                    onClick = { menuFor = null; onMention(name) }
                                )
                            }
                            if (!me && canKick) {
                                androidx.compose.material3.DropdownMenuItem(
                                    text = { Text("👢 Kick") },
                                    onClick = { menuFor = null; onKick(name) }
                                )
                                androidx.compose.material3.DropdownMenuItem(
                                    text = { Text("👋 Bump") },
                                    onClick = { menuFor = null; onBump(name) }
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
internal fun RoomKickSheet(
    names: List<String>,
    colorFor: (String) -> Color = { Color(0xFF2F80ED) },
    onDismiss: () -> Unit,
    onPick: (String) -> Unit
) {
    val ink = if (AppAppearance.palette.dark) Color(0xFFE8EEF9) else Color(0xFF1E2A3B)
    val line = if (AppAppearance.palette.dark) Color.White.copy(alpha = 0.08f) else Color.Black.copy(alpha = 0.06f)
    // 📜 the sheet is at most 40% of the screen height; the names scroll inside it with a visible scrollbar
    val screenH = androidx.compose.ui.platform.LocalConfiguration.current.screenHeightDp
    val scroll = rememberScrollState()
    var viewportPx by remember { mutableStateOf(0) }
    androidx.compose.ui.window.Dialog(
        onDismissRequest = onDismiss,
        properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .clickable(
                    interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                    indication = null
                ) { onDismiss() },
            contentAlignment = Alignment.BottomCenter
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .roomWhiteCard(RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp))
                    .clickable(
                        interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                        indication = null
                    ) { }
                    .heightIn(max = (screenH * 0.4f).dp)
                    .navigationBarsPadding()
            ) {
                Text(
                    "Kick user",
                    color = ink,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                    modifier = Modifier.fillMaxWidth().padding(vertical = 14.dp)
                )
                Box(
                    Modifier
                        .fillMaxWidth()
                        .weight(1f, fill = false)
                        .onSizeChanged { viewportPx = it.height }
                ) {
                Column(
                    Modifier
                        .fillMaxWidth()
                        .verticalScroll(scroll)
                        .padding(horizontal = 20.dp)
                        .padding(bottom = 8.dp)
                ) {
                    if (names.isEmpty()) {
                        Box(Modifier.fillMaxWidth().height(1.dp).background(line))
                        Text(
                            "No one else is here.",
                            color = Color(0xFF8A96AB),
                            fontSize = 14.sp,
                            textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                            modifier = Modifier.fillMaxWidth().padding(vertical = 12.dp)
                        )
                    }
                    names.forEach { name ->
                        Box(Modifier.fillMaxWidth().height(1.dp).background(line))
                        Text(
                            name,
                            color = colorFor(name),
                            fontSize = 14.sp,
                            textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onPick(name) }
                                .padding(vertical = 12.dp)
                        )
                    }
                }
                // visible scrollbar thumb (the plain scroll has none)
                val maxV = scroll.maxValue.toFloat()
                if (maxV > 0f && viewportPx > 0) {
                    val vp = viewportPx.toFloat()
                    val thumbPx = vp * vp / (vp + maxV)
                    val thumbY = (scroll.value / maxV) * (vp - thumbPx)
                    val density = androidx.compose.ui.platform.LocalDensity.current
                    Box(
                        Modifier
                            .align(Alignment.TopEnd)
                            .padding(end = 4.dp)
                            .offset { androidx.compose.ui.unit.IntOffset(0, kotlin.math.round(thumbY).toInt()) }
                            .width(4.dp)
                            .height(with(density) { thumbPx.toDp() })
                            .clip(CircleShape)
                            .background(Color(0xFF9FB3D9))
                    )
                }
                }
            }
        }
    }
}


// ⚠️ A message typed after you were taken out of the room (away too long, kicked or
// banned): a white card with a warning sign, "You are not in this room" and Ok.
@Composable
internal fun NotInRoomDialog(onOk: () -> Unit) {
    val dark = AppAppearance.palette.dark
    androidx.compose.ui.window.Dialog(onDismissRequest = onOk) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(if (dark) MigCardSurface else Color.White)
                .padding(horizontal = 26.dp, vertical = 30.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("⚠️", fontSize = 76.sp)
            Spacer(Modifier.height(14.dp))
            Text(
                "You are not in this room",
                color = if (dark) Color(0xFFAEBBD6) else Color(0xFF8FA6C4),
                fontSize = 17.sp,
                textAlign = androidx.compose.ui.text.style.TextAlign.Center
            )
            Spacer(Modifier.height(28.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
                    .shadow(4.dp, RoundedCornerShape(6.dp))
                    .clip(RoundedCornerShape(6.dp))
                    .background(Color(0xFF1B3A5C))
                    .clickable { onOk() },
                contentAlignment = Alignment.Center
            ) {
                Text("Ok", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}


// =============================================================================
// 🏠 Room top cards, design 3 (same as the web): soft pastel cards (blue / mint
// / lilac) with a coloured heading and dark text.
// =============================================================================
@Composable
internal fun RoomPastelCard(
    ink: Color,
    from: Color,
    to: Color,
    title: String,
    titleExtra: String = "",
    content: @Composable () -> Unit = {}
) {
    val shape = RoundedCornerShape(18.dp)
    // 🫧 Glass theme: clear glass that keeps the card's tint
    val glass = glassUiOn() && !AppAppearance.palette.dark
    Column(
        Modifier
            .fillMaxWidth()
            .shadow(if (glass) 6.dp else 4.dp, shape, ambientColor = Color(0xFF2850A0), spotColor = Color(0xFF2850A0))
            .clip(shape)
            .background(
                if (glass) Brush.linearGradient(listOf(from.copy(alpha = 0.62f), Color.White.copy(alpha = 0.38f)))
                else Brush.linearGradient(listOf(from, to))
            )
            .background(Brush.verticalGradient(0f to Color.White.copy(alpha = if (glass) 0.25f else 0f), 0.4f to Color.Transparent))
            .border(1.5.dp, Color.White.copy(alpha = 0.95f), shape)
            .padding(horizontal = 14.dp, vertical = 10.dp)
    ) {
        Text(
            androidx.compose.ui.text.buildAnnotatedString {
                append(title)
                if (titleExtra.isNotBlank()) withStyle(SpanStyle(color = Color(0xFF0B2A5B))) { append(titleExtra) }
            },
            color = ink, fontSize = 14.5.sp, fontWeight = FontWeight.ExtraBold, lineHeight = 20.sp
        )
        content()
    }
}


// 🏠 The room's welcome (design 1, like the web): a white card with a green
// left edge, a small icon box and the heading in capitals.
@Composable
internal fun RoomWelcomeCard1(head: String, body: String) {
    var cut = 0
    while (cut < head.length && !head[cut].isLetterOrDigit()) cut++
    val icon = head.substring(0, cut).trim().ifBlank { "🏷️" }
    val heading = head.substring(cut).replace("🎉", "").replace("✨", "").trim().ifBlank { "Welcome" }
    val edge = Color(0xFF0E9F8E)
    val shape = RoundedCornerShape(18.dp)
    // 🫧 Glass theme: clear white glass
    val glassW = glassUiOn() && !AppAppearance.palette.dark
    Box(
        Modifier
            .fillMaxWidth()
            .shadow(if (glassW) 6.dp else 5.dp, shape, ambientColor = Color(0xFF2850A0), spotColor = Color(0xFF2850A0))
            .clip(shape)
            .background(
                if (glassW) Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.66f), Color.White.copy(alpha = 0.36f)))
                else Brush.verticalGradient(listOf(Color.White, Color(0xFFF6F9FF)))
            )
            .border(1.5.dp, Color.White.copy(alpha = 0.95f), shape)
    ) {
        Box(Modifier.matchParentSize()) { Box(Modifier.fillMaxHeight().width(5.dp).background(edge)) }
        Column(Modifier.padding(start = 16.dp, end = 12.dp, top = 10.dp, bottom = 10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier.size(26.dp).clip(RoundedCornerShape(9.dp)).background(Color(0xFFE0F6F2)),
                    contentAlignment = Alignment.Center
                ) { Text(icon, fontSize = 14.sp) }
                Spacer(Modifier.width(8.dp))
                Text(heading.uppercase(Locale.getDefault()), color = edge, fontSize = 12.sp, fontWeight = FontWeight.Black, letterSpacing = 1.sp)
            }
            if (body.isNotBlank()) {
                Spacer(Modifier.height(6.dp))
                Text(body, color = Color(0xFF1E293B), fontSize = 14.sp, lineHeight = 20.sp)
            }
        }
    }
}


// 🏠 The room's top card (same as the web): ONE card with three parts divided
// by thin white lines — "managed by" (blue tint), the welcome (white, green
// edge, icon box, heading in capitals) and who is here (lilac tint). Clear
// glass in the Glass theme.
@Composable
internal fun RoomTopOneCard(manager: String, welcomeHead: String, welcomeBody: String, people: List<String>) {
    // "2 · three separate cards": solid white cards (no glass), each with a lip
    // in its own colour — blue (managed by), green (welcome), lilac (who is here).
    val shape = RoundedCornerShape(18.dp)
    @Composable
    fun Part(lip: Color, bg: Brush, content: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit) {
        Column(
            Modifier
                .fillMaxWidth()
                .padding(bottom = 3.dp)
                .mgLip(lip, 18.dp)
                .clip(shape)
                .background(bg)
                .border(2.dp, Color.White, shape)
                .padding(horizontal = 14.dp, vertical = 10.dp),
            content = content
        )
    }
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        // managed by
        Part(Color(0xFF8DB8EE), Brush.linearGradient(listOf(Color(0xFFE3F0FD), Color.White))) {
            Text(
                androidx.compose.ui.text.buildAnnotatedString {
                    append("🛡️ This room is managed by: ")
                    withStyle(SpanStyle(color = Color(0xFF0B2A5B))) { append(manager) }
                },
                color = Color(0xFF1565D8), fontSize = 14.5.sp, fontWeight = FontWeight.ExtraBold, lineHeight = 20.sp
            )
        }
        // welcome
        var cut = 0
        while (cut < welcomeHead.length && !welcomeHead[cut].isLetterOrDigit()) cut++
        val icon = welcomeHead.substring(0, cut).trim().ifBlank { "🏷️" }
        val heading = welcomeHead.substring(cut).replace("🎉", "").replace("✨", "").trim().ifBlank { "Welcome" }
        val edge = Color(0xFF0E9F8E)
        Part(Color(0xFF7CC9BE), Brush.linearGradient(listOf(Color.White, Color.White))) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier.size(26.dp).clip(RoundedCornerShape(9.dp)).background(Color(0xFFE0F6F2)),
                    contentAlignment = Alignment.Center
                ) { Text(icon, fontSize = 14.sp) }
                Spacer(Modifier.width(8.dp))
                Text(heading.uppercase(Locale.getDefault()), color = edge, fontSize = 12.sp, fontWeight = FontWeight.Black, letterSpacing = 1.sp)
            }
            if (welcomeBody.isNotBlank()) {
                Spacer(Modifier.height(6.dp))
                Text(welcomeBody, color = Color(0xFF1E293B), fontSize = 14.sp, lineHeight = 20.sp)
            }
        }
        // who is here
        Part(Color(0xFFC9B2F2), Brush.linearGradient(listOf(Color(0xFFF1E8FB), Color.White))) {
            Text("👫 Currently in this room", color = Color(0xFF6D28D9), fontSize = 14.5.sp, fontWeight = FontWeight.ExtraBold, lineHeight = 20.sp)
            if (people.isNotEmpty()) {
                Spacer(Modifier.height(4.dp))
                Text(people.joinToString(", "), color = Color(0xFF1E293B), fontSize = 14.sp, fontWeight = FontWeight.SemiBold, lineHeight = 20.sp)
            }
        }
    }
}

// 🎛 A small round button of the dark long-press pill (Copy / Translate / Report):
// a soft tint of its colour with a thin rim. Holding it shows its name above the
// pill (onHint); letting go without moving still counts as a tap.
// ↩ Reply stands out in the long-press bar (miglife 2026-12-03, look A): a gold pill
// with the word on it and a white ring, so it is the first thing people see
@Composable
private fun LongPressReplyPill(onHint: (String?) -> Unit, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .height(30.dp)
            .shadow(3.dp, RoundedCornerShape(50), clip = false)
            .clip(RoundedCornerShape(50))
            .background(Color.White)
            .padding(2.dp)
            .clip(RoundedCornerShape(50))
            .background(Brush.verticalGradient(listOf(Color(0xFFFFE27A), Color(0xFFF5B700))))
            .pointerInput("reply") {
                detectTapGestures(
                    onPress = {
                        onHint("Reply")
                        tryAwaitRelease()
                        onHint(null)
                    },
                    onTap = { onClick() }
                )
            }
            .padding(horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text("↩ Reply", color = Color(0xFF5A3A00), fontSize = 13.sp, fontWeight = FontWeight.Black, maxLines = 1)
    }
}

@Composable
private fun LongPressRoundButton(icon: String, tint: Color, label: String, onHint: (String?) -> Unit, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .size(26.dp)
            // R2-A: a solid white round key (its icon shows clearly on the blue-green bar)
            .shadow(2.dp, CircleShape, clip = false)
            .clip(CircleShape)
            .background(Color.White)
            .pointerInput(label) {
                detectTapGestures(
                    onPress = {
                        onHint(label)
                        tryAwaitRelease()
                        onHint(null)
                    },
                    onTap = { onClick() }
                )
            },
        contentAlignment = Alignment.Center
    ) { Text(icon, fontSize = 12.sp) }
}


// 🎨 Gift line colours (miglife's list): Green, Blue, Black, Pink, Red, Nude,
// Avocado — picked from the message id, so everyone sees the same colour and the
// same gift looks different each time. Same pick as the web's giftLineColor().
private val GiftLineColors = listOf(
    Color(0xFF1E9E5A), Color(0xFF1E6FD9), Color(0xFF1F1F24), Color(0xFFFF2D95),
    Color(0xFFD32F2F), Color(0xFFC08A6E), Color(0xFF6B8E23)
)
internal fun giftLineColorFor(key: String): Color {
    var h = 0
    for (c in key) h = h * 31 + c.code
    val n = GiftLineColors.size
    val c = GiftLineColors[((h % n) + n) % n]
    // Black reads as light grey on the dark theme
    return if (c == Color(0xFF1F1F24) && AppAppearance.palette.dark) Color(0xFFD9DEE8) else c
}


// ⚡ Speed: the chat list used to build these patterns again for EVERY message
// it drew (and again on every scroll) — now each is built once.
private val ChatMentionRegex = Regex("@[A-Za-z0-9_.-]+")
private val ChatLowCardEndRegex = Regex("(10|[2-9JQKA])([♠♥♦♣])$")
private val ChatTpCardRegex = Regex("\\[(10|[2-9JQKA])([♠♥♦♣])\\]")
private val ChatCricketTokenRegex = Regex("\\{(\\d|OUT|NOTOUT|DRS|DUCK)\\}")
private val ChatLevelBracketRegex = Regex("\\[(\\d+)]")

/** 🍀 name → line index of their Lucky User announcement; worked out again only when the chat list changes. */
private object LuckyAnnounceIndex {
    private val re = Regex("Congratulations (.+?)! You are", RegexOption.IGNORE_CASE)
    // 🍀 every Lucky User announcement in order (name, line index). The latest one before a line
    // says who was Lucky User at that moment, so that person's lines stay pink for their own window.
    fun sequence(list: List<String>): List<Pair<String, Int>> {
        val out = ArrayList<Pair<String, Int>>()
        list.forEachIndexed { i, t ->
            if (t.startsWith("🍀 Lucky Bot:")) re.find(t)?.groupValues?.get(1)?.trim()?.lowercase(java.util.Locale.getDefault())?.let { out.add(it to i) }
        }
        return out
    }
    private var lastList: List<String>? = null
    private var lastMap: Map<String, Int> = emptyMap()
    fun of(list: List<String>): Map<String, Int> {
        if (list === lastList) return lastMap
        val m = HashMap<String, Int>()
        list.forEachIndexed { i, t ->
            if (t.startsWith("🍀 Lucky Bot:")) re.find(t)?.groupValues?.get(1)?.trim()?.lowercase(java.util.Locale.getDefault())?.let { m[it] = i }
        }
        lastList = list; lastMap = m
        return m
    }
}

// 🔐 Share Permissions: the table row a user holds with the highest rank wins.
// Badge emojis map to the table's keys (role badges and Color Shop badges).
private val SharePermOrder = listOf(
    "MENTOR", "MERCHANT", "king", "queen", "mafia", "vip", "diamond", "premium",
    "supporter", "streamer", "ELITE_USER", "EXECUTIVE_BOARD", "COUNTRY_REPRESENTATIVE", "STAFF", "ADMIN", "OWNER"
)
internal fun sharePermAllowed(table: Map<String, Map<String, Any?>>?, badges: List<String>, what: String): Boolean {
    if (table == null) return false
    // (2026-11 fix) ANY row the user holds that allows it is enough. Before, only the
    // HIGHEST row counted, so e.g. buying a Supporters Badge (no pictures) took away the
    // pictures a VIP row gave.
    return badges.mapNotNull { BADGE_EMOJI_TO_ROLE_KEY[it] }
        .filter { it in SharePermOrder }
        .any { k -> table[k]?.get(what) == true }
}

// ⚠️ "Chat Room — Unable to join chat room …" (miglife picked design C, on a light
// card like the other popups): a glowing ring icon, the room's name in bold, and
// for a kick a bar with the minutes left. tone = "kick" | "ban" | "bump".
@Composable
private fun ChatRoomWarningDialog(
    tone: String,
    roomName: String,
    minutesLeft: Int = 0,
    totalMinutes: Int = 30,
    onOk: () -> Unit
) {
    val ring = when (tone) { "ban" -> Color(0xFFE53935); "bump" -> Color(0xFF3B82F6); else -> Color(0xFFFFB020) }
    val icon = when (tone) { "ban" -> "🚫"; "bump" -> "👋"; else -> "⚠️" }
    val btn = when (tone) {
        "ban" -> Brush.horizontalGradient(listOf(Color(0xFFFF5A5F), Color(0xFFD32F2F)))
        "bump" -> Brush.horizontalGradient(listOf(Color(0xFF3B82F6), Color(0xFF8B5CF6)))
        else -> Brush.horizontalGradient(listOf(Color(0xFFFFC23D), Color(0xFFFF8A00)))
    }
    val btnInk = if (tone == "kick") Color(0xFF1B1300) else Color.White
    val ink = Color(0xFF0F1C33)
    val body = buildAnnotatedString {
        append(
            when (tone) {
                "ban" -> "Unable to join chat room. You were recently banned from "
                "bump" -> "You were bumped from "
                else -> "Unable to join chat room. You were recently kicked from "
            }
        )
        withStyle(SpanStyle(color = ink, fontWeight = FontWeight.Bold)) { append(roomName) }
        append(if (tone == "bump") ". You can come back in right away." else ".")
    }
    androidx.compose.ui.window.Dialog(
        onDismissRequest = { },
        properties = androidx.compose.ui.window.DialogProperties(dismissOnBackPress = false, dismissOnClickOutside = false)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .shadow(20.dp, RoundedCornerShape(24.dp))
                .background(
                    Brush.verticalGradient(listOf(Color(0xF5FFFFFF), Color(0xD6FFFFFF))),
                    RoundedCornerShape(24.dp)
                )
                .border(1.5.dp, Color(0xE6FFFFFF), RoundedCornerShape(24.dp))
                .padding(start = 20.dp, end = 20.dp, top = 24.dp, bottom = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Box(
                modifier = Modifier
                    .size(70.dp)
                    .shadow(14.dp, CircleShape, ambientColor = ring, spotColor = ring)
                    .background(Color.White, CircleShape)
                    .border(3.dp, ring, CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Text(icon, fontSize = 30.sp)
            }
            Spacer(Modifier.height(14.dp))
            Text("Chat Room", fontSize = 17.sp, fontWeight = FontWeight.Black, color = ink)
            Spacer(Modifier.height(6.dp))
            Text(
                body, fontSize = 13.sp, lineHeight = 19.sp, color = Color(0xFF6B778C),
                textAlign = androidx.compose.ui.text.style.TextAlign.Center
            )
            if (tone == "kick") {
                Spacer(Modifier.height(14.dp))
                val part = (minutesLeft.toFloat() / totalMinutes.coerceAtLeast(1)).coerceIn(0.04f, 1f)
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(6.dp)
                        .background(Color(0xFFEEF1F6), RoundedCornerShape(50))
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth(part)
                            .height(6.dp)
                            .background(
                                Brush.horizontalGradient(listOf(Color(0xFFFFC23D), Color(0xFFFF8A00))),
                                RoundedCornerShape(50)
                            )
                    )
                }
                Spacer(Modifier.height(6.dp))
                Text("⏱ $minutesLeft min left", fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, color = Color(0xFFB7791F))
            }
            if (tone == "ban") {
                Spacer(Modifier.height(12.dp))
                Text(
                    "🛡 Ask the room admin to unban you",
                    fontSize = 12.sp, fontWeight = FontWeight.ExtraBold, color = Color(0xFFB3261E),
                    modifier = Modifier
                        .background(Color(0xFFFFE3E3), RoundedCornerShape(50))
                        .padding(horizontal = 12.dp, vertical = 4.dp)
                )
            }
            Spacer(Modifier.height(16.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(44.dp)
                    .background(btn, RoundedCornerShape(12.dp))
                    .clickable { onOk() },
                contentAlignment = Alignment.Center
            ) {
                Text("Ok", fontSize = 14.sp, fontWeight = FontWeight.ExtraBold, color = btnInk)
            }
        }
    }
}

// 🌙 A pale chat bubble: as it is in the light themes; in Dark Night a deep
// version of it (the text on it is made light there).
internal fun roomLightBubble(argb: Long): Color =
    if (AppAppearance.palette.dark) themedSurface(argb) else Color(argb)

// =============================================================================
// 💭 / 🎁 / 👤 THE NAME AND FEELING LISTS OVER THE CHAT
// (moved out of FullRoomPage: that function is near the JVM's 64 KB method limit)
// =============================================================================

/** The room's /feel state, remembered once by FullRoomPage. */
internal class RoomFeelUi {
    var lastFeelAtMs by mutableLongStateOf(0L)
    var showGallery by mutableStateOf(false)
    var showSounds by mutableStateOf(false)      // 🔊 SoundMig over the room
    var selfPick by mutableStateOf(false)
    var choices by mutableStateOf<List<FeelK>>(emptyList())
}

/** What the writing box asks for: an @mention list, a /gift (/f /fr /uf /feel) name list, or the feelings. */
internal data class RoomPickState(
    val message: String,
    val mentionAtIndex: Int,
    val mentionSuggestions: List<String>,
    val pickCommand: String?,
    val giftNameQuery: String,
    val giftCandidates: List<String>,
    val feelTyped: Boolean,
    val feelWords: List<String>,
    val feelHasName: Boolean,
    val feelOptions: List<FeelK>
)

internal fun roomPickState(
    message: String,
    username: String,
    roomUsernames: List<String>,
    feelChoices: List<FeelK>,
    feelSelfPick: Boolean
): RoomPickState {
    val loc = Locale.getDefault()
    // @ mention autocomplete: typing "@" (optionally followed by a partial name, with
    // no space yet) lists the room's users.
    val mentionAtIndex = message.lastIndexOf('@')
    val mentionQuery = if (mentionAtIndex >= 0) {
        val after = message.substring(mentionAtIndex + 1)
        if (after.any { it.isWhitespace() }) null else after
    } else null
    val mentionSuggestions = if (mentionQuery != null) {
        roomUsernames.filter { it.lowercase(loc).startsWith(mentionQuery.lowercase(loc)) }
    } else emptyList()

    // /gift recipient list (like the mig room): as soon as "/gift" is typed, everyone in
    // the room is listed; typing part of a name narrows it; tapping a name fills in
    // "/gift <name> ". The first row, "Everyone", starts a Gift Shower. The same list
    // opens for /f, /fr (friend request), /uf (unfriend) and /feel ("Just me" first).
    val typed = message.trimStart()
    // 💭 /feel: first the people in the room (or "Just me"), then the feelings to pick from
    val feelTyped = typed.startsWith("/feel", ignoreCase = true) && (typed.length == 5 || typed[5].isWhitespace())
    val feelWords = if (feelTyped) typed.substring(5).trim().split(Regex("\\s+")).filter { it.isNotBlank() } else emptyList()
    // the first word is a name: someone in the room, or (like a gift) any ID typed with a space after it
    val feelHasName = feelWords.firstOrNull()?.let { w ->
        roomUsernames.any { it.equals(w, ignoreCase = true) } ||
            (FeelCatalog.match(w, feelChoices) == null && !w.equals("miss", true) && !w.equals("missing", true) &&
                (feelWords.size > 1 || typed.endsWith(" ")))
    } == true
    val feelStep = if (feelHasName) feelWords.drop(1) else feelWords
    fun norm(t: String) = t.lowercase(loc).filter { it.isLetterOrDigit() }
    val feelQuery = norm(feelStep.joinToString(""))
    val feelPicked = feelStep.isNotEmpty() && typed.endsWith(" ") && feelChoices.any { it.id == feelQuery || norm(it.label) == feelQuery }
    val feelOptions = if (feelTyped && !typed.contains(" -m", ignoreCase = true) && !feelPicked &&
        (feelSelfPick || (feelHasName && (typed.endsWith(" ") || feelStep.isNotEmpty())))
    ) {
        feelChoices.filter { f -> feelQuery.isBlank() || f.id.startsWith(feelQuery) || norm(f.label).startsWith(feelQuery) }
    } else emptyList()

    val pickCommand = listOf("/gift", "/feel", "/fr", "/uf", "/f").firstOrNull { cmd ->
        typed.startsWith(cmd, ignoreCase = true) && (typed.length == cmd.length || typed[cmd.length].isWhitespace())
    }
    val giftNameQuery = if (pickCommand != null) typed.substring(pickCommand.length).trimStart() else ""
    val giftCandidates = if (pickCommand != null && giftNameQuery.none { it.isWhitespace() } && !(pickCommand == "/feel" && feelSelfPick)) {
        roomUsernames.filter { name ->
            !name.equals(username, ignoreCase = true) && name.lowercase(loc).startsWith(giftNameQuery.lowercase(loc))
        }
    } else emptyList()
    return RoomPickState(
        message, mentionAtIndex, mentionSuggestions, pickCommand, giftNameQuery, giftCandidates,
        feelTyped, feelWords, feelHasName, feelOptions
    )
}

/** The feeling list (after "/feel name ") or the name list, over the left of the chat. */
@Composable
internal fun androidx.compose.foundation.layout.BoxScope.RoomPickerOverlay(
    pick: RoomPickState,
    pickerNames: List<String>,
    photos: Map<String, String>,
    onSetMessage: (String) -> Unit,
    onFeelSelf: () -> Unit
) {
    if (pick.feelOptions.isNotEmpty()) {
        // 💭 the feelings (scroll, tap one → "/feel name sad "; send it, or add -m message)
        RoomFeelPickerCard(
            feels = pick.feelOptions,
            onPick = { f ->
                val namePart = if (pick.feelHasName) "${pick.feelWords.first()} " else ""
                onSetMessage("/feel $namePart${f.id} ")
            },
            modifier = Modifier
                .align(Alignment.BottomStart)
                .padding(8.dp)
                .widthIn(min = 190.dp)
                .fillMaxWidth(0.6f)
                .heightIn(max = 300.dp)
        )
    } else if (pickerNames.isNotEmpty()) {
        val showingGift = pick.giftCandidates.isNotEmpty()
        val pickIsFeel = pick.pickCommand == "/feel"
        val pickIsGift = pick.pickCommand == "/gift"
        RoomNamePickerCard(
            title = when {
                !showingGift -> "👤 Mention a user"
                pickIsFeel -> "💭 Feel with…"
                pickIsGift -> "🎁 Send a gift to…"
                pick.pickCommand == "/uf" -> "💔 Unfriend…"
                else -> "👋 Send a friend request to…"
            },
            names = pickerNames,
            photos = photos,
            showEveryone = showingGift && (pickIsGift || pickIsFeel) && pick.giftNameQuery.isEmpty(),
            isMention = !showingGift,
            everyoneEmoji = if (pickIsFeel) "💭" else "🎁",
            everyoneTitle = if (pickIsFeel) "Just me" else "Everyone",
            everyoneSub = if (pickIsFeel) "A feeling of my own" else "Gift Shower · /gift all",
            onEveryone = { if (pickIsFeel) onFeelSelf() else onSetMessage("/gift all ") },
            onPick = { name ->
                onSetMessage(
                    if (showingGift) "${pick.pickCommand ?: "/gift"} $name "
                    else "${pick.message.substring(0, pick.mentionAtIndex)}@$name "
                )
            },
            modifier = Modifier
                // sits right on top of the text bar (where your thumb is), not at the top of the room
                .align(Alignment.BottomStart)
                .padding(8.dp)
                // about half the width, never narrower than 175 dp
                .widthIn(min = 175.dp)
                .fillMaxWidth(0.52f)
        )
    }
}

/** 💭 FeelMig over the room (from the ⋮ menu): tap a feeling → it is sent in this room. */
@Composable
internal fun RoomFeelGalleryDialog(feelUi: RoomFeelUi, roomName: String, username: String, myLevel: Long) {
    androidx.compose.ui.window.Dialog(
        onDismissRequest = { feelUi.showGallery = false },
        properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)
    ) {
        FeelGalleryPage(roomName = roomName, myName = username, myLevel = myLevel, onBack = { feelUi.showGallery = false })
    }
}

/** ↩ The reply preview bar above the game / bet boxes (moved out of FullRoomPage for size). */
@Composable
internal fun RoomReplyPreviewBar(name: String, nameColor: Color, snippet: String, onCancel: () -> Unit) {
    // 💬 2026-12-03 (miglife picked C): a floating card — the person's letter in their own
    // colour, their name in that colour, the line with emote pictures, ✕; it slides up when
    // it opens, and pulling it DOWN cancels the reply (the typed words stay).
    var dragY by remember { mutableFloatStateOf(0f) }
    val appear = remember { Animatable(0f) }
    LaunchedEffect(name, snippet) {
        dragY = 0f
        appear.snapTo(0f)
        appear.animateTo(1f, tween(220))
    }
    val density = androidx.compose.ui.platform.LocalDensity.current
    val dismissPx = with(density) { 56.dp.toPx() }
    val dark = AppAppearance.palette.dark
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(start = 10.dp, end = 10.dp, bottom = 6.dp, top = 2.dp)
            .graphicsLayer {
                translationY = dragY + (1f - appear.value) * 40.dp.toPx()
                alpha = (appear.value * (1f - (dragY / (dismissPx * 1.6f)).coerceIn(0f, 1f))).coerceIn(0f, 1f)
            }
            .pointerInput(name, snippet) {
                detectVerticalDragGestures(
                    onDragEnd = { if (dragY > dismissPx) onCancel() else dragY = 0f },
                    onDragCancel = { dragY = 0f }
                ) { change, dy ->
                    change.consume()
                    dragY = (dragY + dy).coerceAtLeast(0f)
                }
            }
            .shadow(6.dp, RoundedCornerShape(14.dp))
            .clip(RoundedCornerShape(14.dp))
            .background(if (dark) MigCardSurface else Color.White)
            .padding(start = 8.dp, end = 6.dp, top = 7.dp, bottom = 7.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.width(4.dp).height(34.dp).clip(RoundedCornerShape(4.dp)).background(nameColor))
        Spacer(Modifier.width(8.dp))
        Box(
            Modifier.size(32.dp).clip(CircleShape)
                .background(Brush.linearGradient(listOf(nameColor.copy(alpha = 0.75f), nameColor))),
            contentAlignment = Alignment.Center
        ) {
            Text(name.trim().take(1).uppercase(), color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Black)
        }
        Spacer(Modifier.width(9.dp))
        Column(Modifier.weight(1f)) {
            Text(text = "↩ $name", color = darkModeInk(nameColor), fontSize = 13.sp, fontWeight = FontWeight.Bold, maxLines = 1)
            ReplyQuoteEmoteText(text = snippet, color = MigMuted, fontSize = 13, maxLines = 1)
        }
        Box(
            modifier = Modifier
                .size(30.dp)
                .clip(CircleShape)
                .clickable { onCancel() },
            contentAlignment = Alignment.Center
        ) {
            Text("✕", color = MigMuted, fontSize = 15.sp)
        }
    }
}


// 🚫 Block popup B3 (miglife): a small dark card at the bottom — 🚫 "name blocked ·
// You won't see each other" (✓ green for unblocked) and OK. Only I see it; it goes
// by itself after 4 seconds.
@Composable
internal fun BlockDonePopup(name: String, blocked: Boolean, onOk: () -> Unit) {
    LaunchedEffect(name, blocked) {
        kotlinx.coroutines.delay(4000)
        onOk()
    }
    androidx.compose.ui.window.Dialog(
        onDismissRequest = onOk,
        properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Box(Modifier.fillMaxSize().clickable(onClick = onOk), contentAlignment = Alignment.BottomCenter) {
            Row(
                Modifier.padding(start = 14.dp, end = 14.dp, bottom = 22.dp).navigationBarsPadding().fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp)).background(Color(0xF0111827))
                    .clickable(enabled = false) {}.padding(14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    Modifier.size(44.dp).clip(RoundedCornerShape(14.dp)).background(
                        Brush.linearGradient(if (blocked) listOf(Color(0xFFF43F5E), Color(0xFFF97316)) else listOf(Color(0xFF10B981), Color(0xFF22C55E)))
                    ),
                    contentAlignment = Alignment.Center
                ) { Text(if (blocked) "🚫" else "✓", color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.Black) }
                Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                    Text("$name ${if (blocked) "blocked" else "unblocked"}", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                    Text(if (blocked) "You won't see each other" else "You can see each other again", color = Color.White.copy(alpha = 0.7f), fontSize = 11.5.sp)
                }
                Text(
                    "OK", color = Color(0xFF111111), fontSize = 12.5.sp, fontWeight = FontWeight.ExtraBold,
                    modifier = Modifier.clip(RoundedCornerShape(10.dp)).background(Color.White).clickable(onClick = onOk).padding(horizontal = 12.dp, vertical = 8.dp)
                )
            }
        }
    }
}

// 🤍 on the white participants list a very light name colour (yellow / gold) is
// hard to read — it is shown a deeper gold there (the chat keeps the real colour)
private fun participantReadable(c: Color): Color {
    val lum = 0.299f * c.red + 0.587f * c.green + 0.114f * c.blue
    // only the very light names (pale yellow …) turn deep gold; admin amber #FFBF00 stays itself
    return if (lum > 0.76f && c.blue < 0.45f) Color(0xFFC99700) else c
}

// 🎨 Modern Light / Dark: rooms show flat text lines ("name: message", every line
// on the left, your own name too) — no chat bubbles, no 3D / 6D layers.
internal const val ROOM_FLAT_LINES = true
