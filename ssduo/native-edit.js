// Photos has already accepted the final UIImage. Stock screenshot UI
// presentation after save is suppressed so the user stays out of the stock sheet.
let presentationCompletion=null;
function screenshotWindow(h) {
  const own=optional(h.capturer,'screenshotsWindow');
  if (own) return own;
  const type=cls('SSScreenshotsWindow');
  if (!type) return null;
  const windows=optional(cls('UIWindow'),'allWindowsIncludingInternalWindows:onlyVisibleWindows:',true,false);
  return Array.isArray(windows) ? windows.find(w=>optional(w,'isKindOfClass:',type)) : null;
}
function hideStockScreenshotUI(h) {
  const win=screenshotWindow(h);
  if (!win) return;
  optional(win,'setAlpha:',0);
  optional(win,'setHidden:',true);
}
function showingScreenshot(win) {
  if (session?.handoff?.suppressed) return false;
  const hidden=optional(win,'isHidden');
  if (hidden==null || hidden) return false;
  const opacity=optional(win,'alpha'), remote=optional(win,'hasRemoteViewController');
  return (opacity==null || opacity>0.01) && (remote==null || !!remote);
}
function currentCapturer(win) {
  const type=cls('SSScreenCapturer');
  if (!type) return null;
  const app=cls('UIApplication').sharedApplication();
  const presenter=optional(app,'screenCapturer') || optional(app,'_screenCapturer') ||
    optional(win,'delegate') || (typeof callback==='function' && optional(app,'valueForKey:','screenCapturer'));
  return optional(presenter,'isKindOfClass:',type) ? presenter : null;
}
function previewAfterSave(image,message,copyFailed,isLong=false) {
  if (!enabled || locked()) return;
  const h={image,message,copyFailed,isLong,suppressed:true};
  try {
    hideStockScreenshotUI(h);
  } catch (_) {
    log('Snip · Unable to hide stock screenshot UI');
  }
  showSavedPreview(image,message,copyFailed,null,isLong);
}
function checkHandoff(s) {
  const h=s.handoff;
  if (!h) return;
  hideStockScreenshotUI(h);
  if (h.suppressed || now()-h.start>=900) {
    close();
  }
}

function markupUnavailable() {
  if (!enabled || locked()) { close();return; }
  fail('Saved, unable to open system editor');
}
function openMarkup(image) {
  if (!enabled || locked()) return;
  let stage='framework';
  try {
    if (!cls('MarkupViewController')) {
      optional(optional(cls('NSBundle'),'bundleWithPath:','/System/Library/PrivateFrameworks/MarkupUI.framework'),'load');
    }
    const type=cls('MarkupViewController');
    if (!type || !type.instancesRespondToSelector_('setImage:') ||
        !type.instancesRespondToSelector_('dataRepresentationEmbeddingSourceImageAndEditModel:error:')) throw Error();
    stage='image';
    const controller=type.alloc().init();
    optional(controller,'setShowShareButtonInToolbar:',false);
    optional(controller,'setAllEditingDisabled:',false);
    controller.setImage_(image);
    controller.view();
    stage='navigation';
    const target=EditorController.alloc().init();
    const item=cls('UIBarButtonItem');
    const cancel=item.alloc().initWithBarButtonSystemItem_target_action_(1,target,'snipCloseMarkup:');
    const share=item.alloc().initWithBarButtonSystemItem_target_action_(9,target,'snipShareMarkup:');
    const bar=optional(controller,'navBar');
    const existing=bar && !optional(bar,'isHidden') && optional(controller,'navItem');
    const root=existing?controller:cls('UINavigationController').alloc().initWithRootViewController_(controller);
    const nav=existing || controller.navigationItem();
    if (!cancel || !share || !nav || !root) throw Error();
    nav.setLeftBarButtonItem_(cancel);
    nav.setRightBarButtonItem_(share);
    stage='window';
    const s=createWindow(screen.bounds(),Infinity,'markup');
    s.markup={controller,target,cancel,share,nav,scale:image.scale(),deadline:now()+3000};
    s.root=root;
    s.win.setWindowLevel_(0);
    s.win.setRootViewController_(root);
    s.win.makeKeyAndVisible();
    log('Snip · Opening iOS Markup');
  } catch (_) {
    log('Snip · Unable to open Markup '+stage);
    markupUnavailable();
  }
}
function checkMarkup(s) {
  const m=s.markup;
  const frame=screen.bounds();
  if (frame[2]>0 && frame[3]>0 && frame.join()!==s.frame.join()) {
    s.frame=frame;s.win.setFrame_(frame);
  }
  if (m.ready) return;
  const view=optional(m.controller,'viewIfLoaded');
  if (optional(view,'window') && optional(m.controller,'contentViewController')) {
    m.ready=true;
    optional(m.controller,'setAnnotationEditingEnabled:',true);
    optional(m.controller,'setToolbarHidden:',false);
    optional(m.controller,'setNeedsToolPickerVisibleWhenAnnotationControllerIsAvailable:',true);
    log('Snip · iOS Markup displayed');
  } else if (now()>=m.deadline) {
    log('Snip · Markup load timed out');
    markupUnavailable();
  }
}
function markupAction(owner,item,key) {
  const m=session?.markup;
  return m && optional(owner,'isEqual:',m.target) && optional(item,'isEqual:',m[key]) &&
    enabled && !locked() ? m : null;
}
function closeMarkup(owner,orig,item) {
  if (markupAction(owner,item,'cancel')) close();
}
function shareMarkup(owner,orig,item) {
  const m=markupAction(owner,item,'share');
  if (!m || !m.ready || m.exporting || optional(m.controller,'presentedViewController')) return;
  m.exporting=true;
  try {
    m.nav.setTitle_('');
    optional(m.controller.view(),'endEditing:',true);
    const data=m.controller.dataRepresentationEmbeddingSourceImageAndEditModel_error_(false,null);
    const image=data && cls('UIImage').imageWithData_scale_(data,m.scale);
    if (!image || !image.CGImage()) throw Error();
    const sheet=cls('UIActivityViewController').alloc().initWithActivityItems_applicationActivities_([image],null);
    optional(sheet.popoverPresentationController(),'setBarButtonItem:',item);
    m.controller.presentViewController_animated_completion_(sheet,true,null);
    log('Snip · Sharing Markup output');
  } catch (_) {
    optional(m.nav,'setTitle:',tr('Unable to export annotations, please try again'));
    log('Snip · Markup export failed');
  } finally { m.exporting=false; }
}
