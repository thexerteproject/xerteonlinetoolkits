/**
 * Licensed to The Apereo Foundation under one or more contributor license
 * agreements. See the NOTICE file distributed with this work for
 * additional information regarding copyright ownership.

 * The Apereo Foundation licenses this file to you under the Apache License,
 * Version 2.0 (the "License"); you may not use this file except in
 * compliance with the License. You may obtain a copy of the License at:
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 * 
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.

 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

(function($){
	
	// media files uploaded to XOT or from YouTube will play using mediaelement.js
	// videos from vimeo will play in their own player

    var evalURL = function(url)
    {
        var trimmedURL = $.trim(url);
        if (trimmedURL.indexOf("'")==0 || trimmedURL.indexOf("+") >=0)
        {
            return eval(url)
        }
        else
        {
            return url;
        }
    }

	$.fn.mediaPlayer = function(options) {
		var defaults = {
				type	:"audio",
				source	:""
			},
			opts = $.extend({}, defaults, options),
			mimeType = '',
			uploadedFile = true,
			thisMedia = this;

        var fileInfo = evalURL(opts.source);
        fileInfo = fileInfo.split(".");
        mimeType = opts.type + "/" + fileInfo[fileInfo.length - 1];

		// audio
		if (opts.type == "audio") {
			opts.height = x_audioBarH;
			if (opts.width == undefined) {
				opts.width = thisMedia.width();
			}

		// audio recorded in browser (e.g. on audioRecord page)
		} else if (opts.type.split("/")[0] == "audio") {
			opts.height = x_audioBarH;
			if (opts.width == undefined) {
				opts.width = thisMedia.width();
			}

		// video
		} else {
			// is it from youtube or vimeo?
			if (opts.source.substring(0,7) === "<iframe") {
				uploadedFile = false;
				mimeType = "video/iframe";
			} else if (opts.source.indexOf("www.youtube.com") != -1 || opts.source.indexOf("//youtu") != -1) {
				uploadedFile = false;
				mimeType = "video/youtube";
			} else if (opts.source.indexOf("vimeo.com") != -1) {
				uploadedFile = false;
				mimeType = "video/vimeo";
			} else if (opts.source.indexOf("yuja") != -1) {
				uploadedFile = false;
				mimeType = "video/mp4";
			}
			else if (opts.source.indexOf("m3u8") != -1) {
				uploadedFile = false;
				mimeType = "application/x-mpegURL";
			}
		}
		
		if (thisMedia.children().length > 0) {
			thisMedia.find("div").detach();
		}
		
		var setUpMedia = function() {
			
			if (mimeType != "video/vimeo" && mimeType != "video/iframe") { // vimeo not supported by mediaelement.js
				
				if (uploadedFile == true) {
					opts.source = evalURL(opts.source);
				}
				
				var element = $('<' + opts.type + '>')
					.attr('preload', 'metadata');
				
				if (opts.height != undefined) {
					element.attr('width', opts.width);
					element.attr('height', opts.height);
				}
				
				element.append($('<source>')
					.attr('type', mimeType)
					.attr('src', opts.source)
				);
				
				var elementobj = element.appendTo(thisMedia);
				
				elementobj.mediaelementplayer({
					startVolume:		x_volume,
					pauseOtherPlayers:	true,
					enableAutosize:		true,
					playpauseText:		x_mediaText[1].label,
					muteText:			x_mediaText[2].label,
					fullscreenText:		x_mediaText[3].label,
					stopText:			x_mediaText[0].label,
					tracksText:			x_mediaText[4].label,
					enableKeyboard:		false,
					enablePluginDebug:  false,
					// Preserve existing page-model and theme selectors; the player template loads matching legacy CSS.
					classPrefix: 'mejs-',
					
					success: function (mediaElement, domObject) {
						// Keep the JAWS text fallback visually hidden even when themes resize buttons.
						var $container = $(mediaElement).parents(".mejs-container");
						$container.find(".mejs-playpause-button button").empty().append($('<span class="mejs-offscreen"></span>').text(x_mediaText[1].label));
						$container.find(".mejs-volume-button button").empty().append($('<span class="mejs-offscreen"></span>').text(x_mediaText[2].label));
						$container.find(".mejs-fullscreen-button button").empty().append($('<span class="mejs-offscreen"></span>').text(x_mediaText[3].label));
						$container.find(".mejs-overlay-play").attr("aria-hidden", true);
						
						if (opts.title != undefined) {
							$container.find(".mejs-mediaelement").attr("aria-label", opts.title);
						} else if (opts.type == "video" && x_mediaText[5].label != "") {
							$container.find(".mejs-mediaelement").attr("aria-label", x_mediaText[5].label);
						}

						// go to next page when media played to end or (if splash video) close lightbox when media played to the end
						if (opts.autoNavigate == "true" && x_pageInfo[x_currentPage].standalone != true && (x_normalPages.indexOf(x_currentPage) + 1 != x_normalPages.length || $(mediaElement).parents(".featherlight-content.splashVideo").length > 0)) {
							mediaElement.addEventListener("ended", function() {
								if ($(mediaElement).parents(".featherlight-content.splashVideo").length > 0) {
									// media shown in lightbox as splash screen - close lightbox but stay on current page
									$(mediaElement).parents('.mejs-container').css("opacity", 0); // prevent seeing the video jumping back to the beginning as the lightbox fades out
									$.featherlight.current().close();
								} else {
									// move to next page
									$x_nextBtn.trigger("click");
								}
							}, false);
						}
						
						mediaElement.addEventListener("volumechange", function(e) { // update volume on all media players on page
							if (e.volume != undefined) {
								x_volume = e.volume;
							} else {
								x_volume = mediaElement.volume;
							}
							$("audio,video").each(function() {
								if (this != domObject) {
									var $this = $(this);
									if ($this.is(":visible")) { // html5
										if ($this[0].volume != x_volume) {
											$this[0].volume = x_volume;
										}
									} else { // flash
										if ($this[0].player.media.volume != x_volume) {
											$this[0].player.media.setVolume(x_volume);
										}
									}
								}
							});
						});
						
						if (opts.startEndFrame != undefined) { // start / end playing video at specified frame
							var startFrame	= opts.startEndFrame[0];
							var endFrame	= opts.startEndFrame[1];
							
							if (startFrame != 0) {
								var canPlay = function () {
									mediaElement.setCurrentTime(startFrame);
									mediaElement.pause();
									mediaElement.removeEventListener("canplay", canPlay); // remove as FF keeps on triggering 'canplay' event
								}
								
								mediaElement.addEventListener("canplay", canPlay);
							}
							
							if (endFrame != 0) {
								mediaElement.addEventListener("timeupdate", function(e) {
									if (mediaElement.currentTime > endFrame) {
										mediaElement.pause();
									}
								}, false);
							}
						}

						if (opts.muted == "true") {
							mediaElement.setMuted(true);
						}
						
						if (opts.autoPlay == "true") { // autoplay media (won't work on iOS on 1st load)
							mediaElement.play();
						}
						
						if (opts.type == "video") {
							// force controls to show when using keyboard only
							$(mediaElement).parents(".mejs-video").focusin(function() {
								if ($(mediaElement).parents(".mejs-video").find(".mejs-controls").css("visibility") == "hidden" || $(mediaElement).parents(".mejs-video").find(".mejs-controls").css("display") == "none") {
									$(mediaElement).parents(".mejs-video").find(".mejs-controls").css({
										"display":		"block",
										"visibility":	"visible"
									});
								}
							});

							mediaElement.addEventListener("loadedmetadata", function(e) {
								// MediaElement 4 forwards the native video through detail.target, without binding callback `this`.
								var $video = $((e.detail && e.detail.target) || e.target || domObject);
								var dimensions = [$video.prop('videoWidth'), $video.prop('videoHeight')];
								if (x_templateLocation.indexOf("modules/decision") != -1) { // decision tree template
									mediaMetadata($video, dimensions);
								} else if (opts.pageName == "introVideo" || opts.pageName == "splashVideo" || opts.pageName == "resourceVideo") { // it's a video from project/page intro, page resource or a splash video
									if (mimeType.toLowerCase() === 'video/mp4') {
										x_introMediaMetadata($video, dimensions)
									}
								} else {
									try {
										eval(x_pageInfo[x_currentPage].type).mediaMetadata($video, dimensions); // send dimensions details back to page
									} catch(e) {};
								}
							});
						}
						
						if (opts.pageName == "mediaHTML5") { // it's media from mediaViewer window not main interface 
							mediaHTML5.mediaFunct(mediaElement);
						} else {
							try {
								eval(x_pageInfo[x_currentPage].type).mediaFunct(mediaElement); // send mediaElement back to page so you can set up events for media
							} catch(e) {};
						}
					},
					
					error: function(mediaElement) {
						console.log('mediaelement problem is detected: %o', mediaElement);
					}

				});
				
			} else if (mimeType == "video/vimeo") {
				// VIMEO
				
				// set up iframe
				thisMedia.empty();
				
				var num = 0;
				while ($("#vimeo" + num).length > 0) {
					num++;
				}
				
				var $iframe = $('<iframe>')
					.attr({
						id:				"vimeo" + num,
						width:			opts.width,
						height:			opts.height,
						frameborder:	"0"
					});
				
				if (opts.source.indexOf("//player.vimeo.com/video/") == -1) {
					opts.source = "//player.vimeo.com/video/" + opts.source.split("vimeo.com/")[opts.source.split("vimeo.com/").length - 1];
				}
				
				$iframe
					.appendTo(thisMedia)
					.attr("src", opts.source + "?api=1&player_id=vimeo" + num);
				
				var startFrame, endFrame;
				
				// receive message from vimeo iframe
				function onMessageReceived(e) {
					var data = JSON.parse(e.originalEvent.data);
					
					switch (data.event) {
						case "ready":
							onReady(data.player_id);
							break;
						   
						case "playProgress":
							onPlayProgress(data);
							break;
						
						case "finish":
							onFinish();
							break;
					}
				}
				
				// send message to vimeo iframe
				function post(action, value) {
					var data = { method: action };
					
					if (value) {
						data.value = value;
					}
					
					$iframe[0].contentWindow.postMessage(data, window.location.protocol + opts.source);
				}
				
				// set up initial stuff - autoplay / start & end frames / volume etc.
				function onReady(player_id) {
					post("setVolume", x_volume);
					
					if (opts.startEndFrame != undefined) { // start / end playing video at specified frame
						startFrame	= opts.startEndFrame[0];
						endFrame	= opts.startEndFrame[1];
						
						if (startFrame != 0) {
							post("seekTo", startFrame);
							post("pause");
						}
						
						if (endFrame != 0) {
							post("addEventListener", "playProgress");
						}
					}
					
					if (opts.autoPlay == "true") { // autoplay media
						post("play");
					}

					// go to next page when media played to end or (if splash video) close lightbox when media played to the end
					if (opts.autoNavigate == "true" && x_pageInfo[x_currentPage].standalone != true && (x_normalPages.indexOf(x_currentPage) + 1 != x_normalPages.length || $(mediaElement).parents(".featherlight-content.splashVideo").length > 0)) {
						post("addEventListener", "finish");
					}
					
					// set up listener so page can keep track of what's going on
					post("addEventListener", "playProgress");
				}
				
				function onPlayProgress(data) {
					// has end time been set?
					if (endFrame > 0) {
						if (data.data.seconds > opts.startEndFrame[1]) {
							post("pause");
						}
					}
					
					try {
						eval(x_pageInfo[x_currentPage].type).mediaFunct(data.player_id, "vimeo", "playProgress", data.data.seconds);
					} catch(e) {};
				}
				
				function onFinish() {
					if ($(mediaElement).parents(".featherlight-content.splashVideo").length > 0) {
						// media shown in lightbox as splash screen - close lightbox but stay on current page
						$(mediaElement).parents('.mejs-container').css("opacity", 0); // prevent seeing the video jumping back to the beginning as the lightbox fades out
						$.featherlight.current().close();
					} else {
						// move to next page
						$x_nextBtn.trigger("click");
					}
				}
				
				// listen for message from the player
				$(window).off("message");
				$(window).on("message", onMessageReceived);

			} else {
				// iframe
				if (opts.source.indexOf("kaltura") != -1 && opts.autoPlay == "true") {
					const $temp = $(opts.source);
					$temp.attr("src", $(opts.source).attr("src") + "&flashvars[autoPlay]=true");
					opts.source = $("<div>").append($temp).html();
				}

				thisMedia.append(opts.source);
			}
		}
		
		
		var checkFileType = function() {
			// if video is flv look for alternative mp4 file to use as this can play in flash player or video tag
			$.ajax({
				url:	evalURL(fileInfo[0] + ".mp4"),
				type:	"HEAD",
				success: function() {
					// mp4 version exists - use this instead
					opts.source = fileInfo[0] + ".mp4";
                    mimeType = 'video/mp4';
					fileInfo.splice(1, 1, "mp4");
					if (thisMedia.data("src") != undefined) { // save this new src so it doesn't have to check again if page returned to
						thisMedia.data("src", opts.source);
					}
					setUpMedia();
				},
				error:	function() {
					// no mp4 version to use - continue with flv
					setUpMedia();
				}
			});
		}

		if (opts.type == "video" && fileInfo[1] == "flv") {
			checkFileType();
		} else {
			setUpMedia();
		}
		
	}
})(jQuery);
