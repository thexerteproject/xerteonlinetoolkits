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

// Tree : Add the tree object to the editor

var EDITOR = (function ($, parent) {

    // Create the tree object and refer locally to it as 'my'
    var my = parent.tree = {},
        toolbox = parent.toolbox,
        // Initialize defaults from user preferences if available
        defaultLanguage = (function() {
            if (typeof user_preferences !== 'undefined' && user_preferences && typeof user_has_preferences !== 'undefined' && user_has_preferences) {
                var editorShowLanguage = user_preferences.editor_show_language;
                return (editorShowLanguage !== undefined && editorShowLanguage !== null && 
                       editorShowLanguage !== false && editorShowLanguage !== 'false' && 
                       editorShowLanguage !== 0 && editorShowLanguage !== '0');
            }
            return false;
        })(),
        defaultAdvanced = false,
        defaultToolbar = (function() {
            if (typeof user_preferences !== 'undefined' && user_preferences) {
                var value = user_preferences.editor_fixed_toolbar_expanded;
                return value !== undefined && value !== null && value !== false && value !== 'false' && value !== 0 && value !== '0';
            }
            return false;
        })(),
        fixedToolbarMode = (function() {
            if (typeof user_preferences !== 'undefined' && user_preferences) {
                var value = user_preferences.editor_fixed_toolbar;
                return value !== undefined && value !== null && value !== false && value !== 'false' && value !== 0 && value !== '0';
            }
            return false;
        })(),
        // Store group defaults for later use
        defaultExpandGroups = (function() {
            if (typeof user_preferences !== 'undefined' && user_preferences && typeof user_has_preferences !== 'undefined' && user_has_preferences) {
                var editorExpandGroups = user_preferences.editor_expand_groups;
                return (editorExpandGroups !== undefined && editorExpandGroups !== null && 
                       editorExpandGroups !== false && editorExpandGroups !== 'false' && 
                       editorExpandGroups !== 0 && editorExpandGroups !== '0');
            }
            return false;
        })(),
        defaultExpandTree = (function() {
            if (typeof user_preferences !== 'undefined' && user_preferences && typeof user_has_preferences !== 'undefined' && user_has_preferences) {
                var editorExpandTree = user_preferences.editor_expand_tree;
                return (editorExpandTree !== undefined && editorExpandTree !== null && 
                       editorExpandTree !== false && editorExpandTree !== 'false' && 
                       editorExpandTree !== 0 && editorExpandTree !== '0');
            }
            return false;
        })()


    // Called once document is ready
    setup = function (xml) {
        var bottom_buttons = $('#bottom_buttons').attr('id', 'bottom_buttons');
        do_bottom_buttons();
        do_buttons();
        build(xml);

        keepalive();
        window.onbeforeunload = unloadFunction;
    },

    keepalive = function()
    {
        var now = new Date().getTime();
        setTimeout(function(){
            var apiBase = (typeof rest_api_url !== 'undefined' && rest_api_url) ? rest_api_url : 'website_code/api/v1/index.php';
            $.ajax({
                type: "GET",
                url: apiBase + "?route=session/keepalive&t=" + now,
                dataType: "json",
                success: function (resp) {
                    keepalive();
                }
            })
        }, 600000);
    },

    unloadFunction = function() {
        // Browsers block synchronous XHR during close/refresh. The lightbox
        // saves synchronously before removing its iframe, outside this event.
        savepreviewasync(true);
        bunload();

    },

	refresh_workspaceMerge = function() {
        var url="editor/importpages/import-choose.php?id="+template_id;
        var now = new Date().getTime();
        $.ajax({
            type: "GET",
			data: { template: templateframework },
            url: url + "&t=" + now,
            dataType: "html",
            success: function (data) {
                $("#subPanels").hide();
                $("#mainPanel").html(data);
            }
        });

	},
    // Add the buttons
    do_buttons = function () {
        var insert_page = function() {
                // TOR 20150514, weird!!
                // Chrome has a strange problem with font-awesome icons on buttons
                // When you click the icon, the event is fired, and the menu is shown, but right after the menu is shown
                // somehow it's hidden again.
                // If you click on the button, but next to the icon, everything works fine
                // By delaying showing the menu, everything works fine.
                setTimeout(function() {
                    $("#shadow").show();
                    $("#insert_menu")
                        .css({
                            "top":	$(".pane-west").position().top + $(".pane-west .content").position().top,
                            "left":	$("#insert_button").position().left
                            })
                        .show();
                }, 20);
        },

        delete_page = function() {
            deleteSelectedNodes();
        },
		
		toggle_advanced = function()
        {
            // Do toggle advanced mode
            advanced_mode = !advanced_mode;

            // redraw buttons and insert menu etc.
            create_tree_buttons();
            toolbox.create_insert_page_menu(advanced_mode);

            // Open/close optional property panel
            if (!advanced_mode) {
                $("div.ui-layout-center").css("padding-right", "8px");
                xerte_layout.hide("east");

            }
            else {
                $("div.ui-layout-center").css("padding-right", "0px");

                xerte_layout.show("east");
                if (screen.width >= 1024)
                {
                    xerte_layout.open("east");
                }
            }
            // redraw page
            var tree = $.jstree.reference("#treeview");
            var ids = tree.get_selected();
            var id;
            if (ids.length>0)
            {
                id = ids[0];
                showNodeData(id);
            }
        },

        duplicate_page = function() {
            duplicateSelectedNodes();
        },

		create_tree_buttons = function() {
            var buttons = $('<div />').attr('id', 'top_buttons');
			if (templateframework == "xerte" || templateframework == "site") {
                var button_def =
                    [
                        {
                            name: language.btnInsert.$label,
                            tooltip: language.btnInsert.$tooltip,
                            icon: 'fa-plus-circle',
                            id: 'insert_button',
                            click: insert_page
                        },
                        {
                            name: language.btnMerge.$label,
                            tooltip: language.btnMerge.$tooltip,
                            icon: 'fa-file-import',
                            id: 'merge_button',
                            click: refresh_workspaceMerge
                        },
                        {
                            name: language.btnDuplicate.$label,
                            tooltip: language.btnDuplicate.$tooltip,
                            icon: 'fa-copy',
                            id: 'copy_button',
                            click: duplicate_page
                        },
                        {
                            name: language.btnDelete.$label,
                            tooltip: language.btnDelete.$tooltip,
                            icon: 'fa-trash',
                            id: 'delete_button',
                            click: delete_page
                        }
                    ];
            } else {
                var button_def =
                    [
                        {
                            name: language.btnInsert.$label,
                            tooltip: language.btnInsert.$tooltip,
                            icon: 'fa-plus-circle',
                            id: 'insert_button',
                            click: insert_page
                        },
                        {
                            name: language.btnDuplicate.$label,
                            tooltip: language.btnDuplicate.$tooltip,
                            icon: 'fa-copy',
                            id: 'copy_button',
                            click: duplicate_page
                        },
                        {
                            name: language.btnDelete.$label,
                            tooltip: language.btnDelete.$tooltip,
                            icon: 'fa-trash',
                            id: 'delete_button',
                            click: delete_page
                        }
                    ]
            }
            if (simple_mode && !disable_advanced) {
                if (advanced_mode) {
                    button_def.push({
                        name: language.btnAdvanced.$label_off,
                        tooltip: language.btnAdvanced.$tooltip_off,
                        icon: 'fa-toggle-on',
                        id: 'advanced_toggle_button',
                        click: toggle_advanced
                    });
                } else {
                    button_def.push({
                        name: language.btnAdvanced.$label_on,
                        tooltip: language.btnAdvanced.$tooltip_on,
                        icon: 'fa-toggle-off',
                        id: 'advanced_toggle_button',
                        click: toggle_advanced
                    });
                }
            }
            $(button_def)
                .each(function (index, value) {
                    var button = $('<button>')
                        .attr('id', value.id)
                        .attr('title', value.tooltip)
                        .click(value.click)
                        .attr('tabindex', index == 0 ? index + 1 : index + 5) // leave gap in tab index for insert page menu & its insert buttons (needed for easy keyboard navigation)
                        .addClass("xerte_button");
                    if (typeof value.icon != 'undefined') {
                        button.append($('<i>').addClass('fa').addClass(value.icon).addClass("xerte-icon").height(14));
                    }
                    if (typeof value.imgicon != 'undefined') {
                        button.append($('<img>')
                            .attr('src', value.imgicon)
                            .height(14));
                    }
                    buttons.append(button);
                });

            $('.ui-layout-west .header').html(buttons);
        };

        create_tree_buttons();

        // If the menu is empty, disable insert
        if (menu_data.menu.length == 1 && menu_data.menu[0].name == "")
        {
            $('#insert_button').prop('disabled', true);
            $('#insert_button').addClass('disabled');
        }

        // Page type
        $('.ui-layout-center .header').append($('<div>').attr('id', 'pagetype'));
        // Save buttons
        var buttons = $('<div />').attr('id', 'save_buttons');
        //todo hide button in non lti

        let buttons_content = [{name:language.btnPreview.$label, tooltip: language.btnPreview.$tooltip, icon:'fa-play', id:'preview_button', click:preview},
            {name:language.btnPublishXot.$label, tooltip: language.btnPublishXot.$tooltip, icon:'fa-globe', id:'publish_button', click:publish}];

        if (lti_session) {
            buttons_content.push({name:'Save', tooltip: "Save project to Edlib", icon:'fas fa-save', id:'lti_save_button', click:lti_save});
        }

        $(buttons_content)
        .each(function(index, value) {
            var button = $('<button>')
                .attr('id', value.id)
                .attr('title', value.tooltip)
                .addClass("xerte_button_dark")
                .click(function(e){
                    $('#loader').show();
                    setTimeout(function(){ value.click(e); }, 250);
                })
                .append($('<i>').addClass('fa').addClass(value.icon).addClass("xerte-icon").height(14))
                .append(value.name);
            buttons.append(button);
        });
        $('.ui-layout-center .header').prepend(buttons);

        // Advanced and language checkboxes
        var checkboxes = $('<div />').attr('id', 'parameter_checkboxes');
        var parameterCheckboxes = [
            {name:language.chkShowLanguage.$label, tooltip: language.chkShowLanguage.$tooltip, id:'language_cb', disabled: true, click:showLanguage},
            {name:language.chkShowAdvanced.$label, tooltip: language.chkShowAdvanced.$tooltip, id:'advanced_cb', disabled: true, click:showAdvanced},
            {name:language.chkShowGroups.$label, tooltip: language.chkShowGroups.$tooltip, id:'groups_cb', disabled: false, click:expandGroups}
        ];
        if (fixedToolbarMode) {
            parameterCheckboxes.splice(2, 0, {name:language.chkShowToolbar.$label, tooltip: language.chkShowToolbar.$tooltip, id:'toolbar_cb', disabled: false, click:showToolbar});
        }
        $(parameterCheckboxes).each(function(index, value) {
            var checkbox = $('<input>')
                .attr('id', value.id)
                .attr('type',  'checkbox')
                .attr('title', value.tooltip)
                .prop('disabled', value.disabled)
                .on('change', value.click);

            // Initialize checkbox state from defaults set at module level
            if (value.id === 'language_cb') {
                checkbox.prop('checked', defaultLanguage);
            } else if (value.id === 'toolbar_cb') {
                checkbox.prop('checked', defaultToolbar);
            } else if (value.id === 'groups_cb') {
                checkbox.prop('checked', defaultExpandGroups);
            } else {
                // Default to false for other checkboxes
                checkbox.prop('checked', false);
            }

            checkboxes.append(checkbox);
            var span = $('<label>')
                .attr('id', value.id + "_span")
                .attr('for', value.id)
                .addClass(value.disabled ? "disabled" : "enabled")
                .append(value.name);
            checkboxes.append(span);
        });
        $('#checkbox_holder').append(checkboxes);
        
        // Now trigger the handlers to apply the initial state
        // Use setTimeout to ensure checkboxes are in DOM and handlers are attached, and after any code that might reset them
        setTimeout(function() {
            // Always trigger handlers to apply the state (they read the checkbox state)
            var languageCb = $('#language_cb');
            if (languageCb.length) {
                // Re-apply preference in case it was reset by other code
                languageCb.prop('checked', defaultLanguage);
                showLanguage();
            }
            
            var groupsCb = $('#groups_cb');
            if (groupsCb.length) {
                // Re-apply preference in case it was reset
                groupsCb.prop('checked', defaultExpandGroups);
                expandGroups();
            }

            var toolbarCb = $('#toolbar_cb');
            if (toolbarCb.length) {
                toolbarCb.prop('checked', defaultToolbar);
                showToolbar();
            }

            var expandTreeCb = $('#expand_tree');
            if (expandTreeCb.length) {
                // Re-apply preference in case it was reset
                expandTreeCb.prop('checked', defaultExpandTree);
                expandTree();
            }
        }, 500);
    },


    build_json = function (node_id) {
        // Preview, publish and save all serialize from lo_data. Commit pending
        // Source edits through the normal change handlers before copying it.
        if (node_id === 'treeroot' && window.XerteCKEditor5Facade &&
            typeof window.XerteCKEditor5Facade.syncSourceData === 'function') {
            window.XerteCKEditor5Facade.syncSourceData();
        }
        var tree = $.jstree.reference("#treeview");
        var node = tree.get_node(node_id, false);
        var obj = {};
		
        $.each(lo_data[node_id], function(key , value){
            obj[key] = value;
        });

        if (node.children.length > 0) {
            obj.children = {};
            for (var i=0; i<node.children.length; i++) {
                key = node.children[i];
                obj.children[i] = build_json(key);
            }
        }
        return(obj);
    },


    preview = function (e) {
        // ***************** TEMPORARY ****************
        //if(previewxmlurl.slice(-11) == "preview.xml") {
        //    previewxmlurl = previewxmlurl.substring(0, previewxmlurl.length-4) + "2.xml";
        //}
        // ***************** TEMPORARY ****************

        var json = build_json("treeroot");
        var clickevent = e || window.event || {};
        var urlparam = "";
        if (clickevent.shiftKey)
        {
            var id = getCurrentPageID();
            if (id !== false)
            {
                urlparam = '&linkID='+id;
            }
        }
        var previewOpenMode = getPreviewOpenModePreference(clickevent);
        // Reserve the tab during the click so saving asynchronously does not block it.
        var previewTab = previewOpenMode === '_blank' ? window.open('', '_blank') : null;
        var apiBase = (typeof rest_api_url !== 'undefined' && rest_api_url) ? rest_api_url : 'website_code/api/v1/index.php';
        var ajax_call = $.ajax({
                url: apiBase + "?route=learning-objects/save",
                data: {
                    fileupdate: 0, //0= preview->preview.xml
                    filename: previewxmlurl,
                    lo_data: encodeURIComponent(JSON.stringify(json)),
                    absmedia: rlourlvariable,
                    template_id: template_id
                },
                //success: function(data){
                //    alert("success");
                //},
                //error: function(data, status, error){
                //    alert(status + ': ' + error);
                //},
                dataType: "json",
                type: "POST"
            }
        )
        .done(function() {
            //alert( "success" );
            // We would also launch the preview window from here
            preview_url ??= "preview.php?template_id="
            $('#loader').hide();
            var url = preview_url + template_id + urlparam;
            if (previewTab && !previewTab.closed) {
                previewTab.location = url;
            } else {
                openPreviewWindow(url, "previewwindow" + template_id, "height=" + template_height + ", width=" + template_width + ", resizable=yes, scrollbars=1", previewOpenMode);
            }
        })
        .fail(function(data, status, error) {
            if (previewTab && !previewTab.closed) {
                previewTab.close();
            }
            $('#loader').hide();
			// alert from play button click
			var sessionError = language.Alert.sessionError;
			var msg = sessionError != undefined ? sessionError.replace(/\\n/g, "\n") : "error";
			alert(msg);
        });
    },


    publish = function () {
    	if(typeof merged !== 'undefined' && merged == true){
    		return;
    	}
        var json = build_json("treeroot");
        var apiBase = (typeof rest_api_url !== 'undefined' && rest_api_url) ? rest_api_url : 'website_code/api/v1/index.php';
        var ajax_call = $.ajax({
                url: apiBase + "?route=learning-objects/save",
                data: {
                    fileupdate: 1, // 1=publish -> data.xml
                    filename: dataxmlurl,
                    preview: previewxmlurl,
                    lo_data: encodeURIComponent(JSON.stringify(json)),
                    absmedia: rlourlvariable,
                    template_id: template_id,
                },

                dataType: "json",
                type: "POST"
            }
        ).done(function() {
            $('#loader').hide();
            //alert( "success" );
        })
        .fail(function() {
            $('#loader').hide();
			// alert from publish button click
			var sessionError = language.Alert.sessionError;
			var msg = sessionError != undefined ? sessionError.replace(/\\n/g, "\n") : "error";
			alert(msg);
        });
    },

    lti_save = function () {
        if(typeof merged !== 'undefined' && merged == true){
            return;
        }
        var json = build_json("treeroot");
        upload_url ??= "editor/upload.php";
        var ajax_call = $.ajax({
                url: upload_url,
                data: {
                    fileupdate: 1, // 1=publish -> data.xml
                    filename: dataxmlurl,
                    preview: previewxmlurl,
                    lo_data: encodeURIComponent(JSON.stringify(json)),
                    absmedia: rlourlvariable,
                    template_id: template_id,
                    lti_save: "true"
                },

                dataType: "html",
                type: "POST"
            }
        ).done(function(result) {
            $('#loader').hide();
            //alert( "success" );
            $("body").html(result);
        })
        .fail(function() {
            $('#loader').hide();
			// alert from publish button click
			var sessionError = language.Alert.sessionError;
			var msg = sessionError != undefined ? sessionError.replace(/\\n/g, "\n") : "error";
			alert(msg);
        });
    },

    savepreview = function()
    {
        savepreviewasync(true);
    },

    savepreviewasync = function (async) {
    	if(typeof merged !== 'undefined' && merged == true){
    		return;
    	}
        var json = build_json("treeroot");
        var apiBase = (typeof rest_api_url !== 'undefined' && rest_api_url) ? rest_api_url : 'website_code/api/v1/index.php';
        var ajax_call = $.ajax({
                url: apiBase + "?route=learning-objects/save",
                data: {
                    fileupdate: 0, // 1=publish -> data.xml
                    filename: previewxmlurl,
                    lo_data: encodeURIComponent(JSON.stringify(json)),
                    absmedia: rlourlvariable,
                    template_id: template_id
                },

                dataType: "json",
                type: "POST",
                cache:false,
                async:async
            })
            .done(function() {
                    $('#loader').hide();
                    //alert( "success" );
                })
            .fail(function() {
                $('#loader').hide();
				// alert from close editor
				alert( "error" );
            });
    },

    getParent = function(key)
    {
        var tree = $.jstree.reference("#treeview");
        var node = tree.get_node(key, false);

        return node.parent;
    },

    getCurrentPageID = function()
    {
        var tree = $.jstree.reference("#treeview"),
            ids = tree.get_selected();

        if(!ids.length) { return false; } // Something needs to be selected

        var id = ids[0];
        // Take chapters into account
        while (id != 'treeroot' && tree.get_parent(id) != 'treeroot'
            && lo_data[id] != undefined && lo_data[id]['attributes'] != undefined && lo_data[id]['attributes'].nodeName != 'chapter'
            && lo_data[tree.get_parent(id)] != undefined && lo_data[tree.get_parent(id)]['attributes'] != undefined && lo_data[tree.get_parent(id)]['attributes'].nodeName != 'chapter')
        {
            id = tree.get_parent(id);
        }

        if (lo_data[id]['attributes'].linkID)
            return lo_data[id]['attributes'].linkID;
        else
            return false;
    },

    getSelectedNodeKeys = function () {
        var tree = $.jstree.reference("#treeview"),
            ids = tree.get_selected();

            return ids[0];
    },

    showLanguage = function(event) {
        if ($('#language_cb').prop('checked'))
        {
            // show
            $('#languagePanel').show();
            $('#languagePanel div.inputtext').attr('contenteditable', 'true');
            defaultLanguage = true;

        }
        else
        {
            $('#languagePanel').hide();
            defaultLanguage = false;
        }
    },

    showAdvanced = function() {
        if ($('#advanced_cb').prop('checked'))
        {
            // show
            $('.advNewNodesLevel').show();
            //$('div.textinput').attr('contenteditable', 'true');
            defaultAdvanced = true;

        }
        else
        {
            $('.advNewNodesLevel').hide();
            defaultAdvanced = false;
        }
    },

    showToolbar = function(){
        defaultToolbar = $('#toolbar_cb').prop('checked');
        if (typeof window.setXerteCke5FixedToolbarExpanded === 'function') {
            window.setXerteCke5FixedToolbarExpanded(defaultToolbar);
        }
    },

    setFixedToolbarMode = function(enabled){
        fixedToolbarMode = !!enabled;
        var checkbox = $('#toolbar_cb');
        if (!fixedToolbarMode) {
            checkbox.remove();
            $('#toolbar_cb_span').remove();
        } else if (!checkbox.length) {
            checkbox = $('<input>')
                .attr('id', 'toolbar_cb')
                .attr('type', 'checkbox')
                .attr('title', language.chkShowToolbar.$tooltip)
                .prop('checked', defaultToolbar)
                .on('change', showToolbar);
            var label = $('<label>')
                .attr('id', 'toolbar_cb_span')
                .attr('for', 'toolbar_cb')
                .addClass('enabled')
                .append(language.chkShowToolbar.$label);
            var groupsCheckbox = $('#groups_cb');
            checkbox.insertBefore(groupsCheckbox);
            label.insertBefore(groupsCheckbox);
        }
    },

    setFixedToolbarExpandedDefault = function(expanded){
        defaultToolbar = !!expanded;
        $('#toolbar_cb').prop('checked', defaultToolbar);
    },

    expandGroups = function(){
        if ($('#groups_cb').prop('checked')) {
            // expand optional property groups
            $('.wizardgroup.wizardoptional.collapsed:not(.wizardnestedgroup) .legend_label').click();
        } else {
            // collapse optional property groups
            $('.wizardgroup.wizardoptional:not(.collapsed):not(.wizardnestedgroup) .legend_label').click();
        }
    },

    expandTree = function(){
        if ($('#expand_tree').prop('checked')) {
            // expand page tree items
            const tree = $.jstree.reference("#treeview");
            $("#treeview").jstree("open_all");
        } else {
            // collapse page tree items
            $("#treeview #treeroot li.jstree-open").each(function() {
                $("#treeview").jstree().close_node({ "id": this.id });
            });
        }
    },

    duplicateNodes = function(tree, id, parent_id, pos, select)
    {
        var current_node = tree.get_node(id, false);

        // This will be the key for the new node
        var key = parent.tree.generate_lo_key();

        // Duplicate the node data, make sure the node gets deep copied!
        lo_data[key] = $.extend(true, {},lo_data[id]);

        // Give unique linkID
        if (lo_data[key].attributes['linkID']) {
            var linkID = 'PG' + new Date().getTime();
            lo_data[key].attributes['linkID'] = linkID;
        }

        // Create node text based on xml, do not use text of original node, as this is not correct
        var deprecatedIcon = toolbox.getExtraTreeIcon(key, "deprecated", [wizard_data[lo_data[key].attributes.nodeName].menu_options.deprecated, wizard_data[lo_data[key].attributes.nodeName].menu_options.deprecatedLevel], wizard_data[lo_data[key].attributes.nodeName].menu_options.deprecated);
        var hiddenIcon = toolbox.getExtraTreeIcon(key, "hidden", lo_data[key].attributes.hidePage == "true" || lo_data[key].attributes.hideContent == "true", lo_data[key].attributes.hidePage == "true" ? language.hidePage.$tooltip : language.hideContent.$tooltip);
        var passwordIcon = toolbox.getExtraTreeIcon(key, "password", lo_data[key].attributes.password != undefined && lo_data[key].attributes.password != '');
        var standaloneIcon = toolbox.getExtraTreeIcon(key, "standalone", lo_data[key].attributes.linkPage == "true" || lo_data[key].attributes.linkPageChapter == "true");
        var unmarkIcon = toolbox.getExtraTreeIcon(key, "unmark", lo_data[key].attributes.unmarkForCompletion == "true" && parent_id == 'treeroot');
		var advancedIcon = toolbox.getExtraTreeIcon(key, "advanced", simple_mode && !disable_advanced && parent_id == 'treeroot' && template_sub_pages.indexOf(lo_data[key].attributes.nodeName) == -1);
        var milestoneIcon = toolbox.getExtraTreeIcon(key, "milestone", lo_data[key].attributes.milestone == "true");
        // Be careful. You cannot just find $("#" + current_node.id + "_text").html(), because if the node is collapsed this will return undefined!
        // var nodeText = $("#" + current_node.id + "_text").html();
        var nodeText = $("<div>").html(current_node.text).find("#" + current_node.id + "_text").html();
        // Nodes that are created in this session are different, and only contain the text. The above line will return undefined for these nodes.
        if (nodeText == undefined)
        {
            nodeText = current_node.text;
        }

        var treeLabel = '<span id="' + key + '_container">' + unmarkIcon + hiddenIcon + milestoneIcon + passwordIcon + standaloneIcon + deprecatedIcon + advancedIcon + '</span><span id="' + key + '_text">' + nodeText + '</span>';
        // Create the tree node
        var this_json = {
            id : key,
            // Replace previous key by new key in id's
            // Note that we know that no special characters are used in the key, so we do not need to escape current_node.id for characters that need escaping in regexp's
            // cf. https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_Expressions#Using_Special_Characters
            text : treeLabel,
            type : current_node.type,
            state: {
                opened:true
            }
        };

        // Add the node
        if (validateInsert(parent_id, current_node.type, tree))
        {
            var newkey = tree.create_node(parent_id, this_json, pos, function(){
                if (select) {
                    tree.deselect_all();
                    tree.select_node(key);
                }
            });
        }

        // Also clone all sub-pages
        $.each(current_node.children, function () {
            duplicateNodes(tree, this, key, "last", false)
        });
    },

    // Make a copy of the currently selected node
    // Presently limited to first node if multiple selected
    duplicateSelectedNodes = function () {
        var tree = $.jstree.reference("#treeview");
        var copy_node, new_node, id, ids = tree.get_selected();

        if(!ids.length) { return false; } // Something needs to be selected

        id = ids[0];
        var nodeName = lo_data[id].attributes.nodeName;

        if (wizard_data[nodeName].menu_options.duplicate == "false") {  // Can't duplicate the node
            alert(language.Alert.duplicateitem.prompt);
            return false;
        }
        
        if (id == "treeroot") { return false; } // Can't copy the root node

        // Determine pos
        var pos;
        var current_node = tree.get_node(id, false);
        var parent_node_id = tree.get_parent(current_node);
        var parent_node = tree.get_node(parent_node_id, false);
        // Walk and count children of 'treeroot' to figure out pos
        var i = 0;
        $.each(parent_node.children, function () {
            if (this == id)
                pos = i;
            i++;
        });
        pos++;

        duplicateNodes(tree, id, parent_node_id, pos, true);

        return true; // Successful

    },

    // Remove the currently selected node
    // Presently limited to the first node if multiple selected
    deleteSelectedNodes = function () {
        var tree = $.jstree.reference("#treeview");
        var copy_node, new_node, id, ids = tree.get_selected();

        if(!ids.length) { return false; } // Something needs to be selected

        id = ids[0];
        var nodeName = lo_data[id].attributes.nodeName;

        if (wizard_data[nodeName].menu_options.remove == "false") {  // Can't remove the root node
            alert(language.Alert.deletenode.error.prompt);
            return false;
        }

        if (!confirm(nodeName == "chapter" ? language.Alert.deletenode.confirm.chapterPrompt : language.Alert.deletenode.confirm.prompt)) {
            return;
        }

        // Get node to select after deleting
        var nodeToSelect = (tree.get_next_dom(id).length > 0) ? tree.get_next_dom(id, true) : tree.get_prev_dom(id, true);
        if (nodeToSelect == false) nodeToSelect = tree.get_prev_dom(id);

        // Delete from the tree
        tree.delete_node(id);

        // Delete
        delete lo_data[id];

        tree.deselect_all();
        tree.select_node(nodeToSelect);

        return true; // Successful
    },

    /** showNodeData has to be done in two steps:
     * 1. First destroy all existing editor, to free up shared resources between the editors
     * 2. Build the new data
     *
     * Step 1. needs to be done carefully when switching between pages, because if we destroy the
     * editor too soon, the blur event doesn't fire!!!
     *
     * So, split the function in 2 parts
     * 1. function with the original name, showNodeData that will call buildPage with a timeout
     * 2. function buildPage that will destroy the editor, and when done, will build the new form (basically the functionallity of the old showNodeData
     *
     */

    showNodeData = function(key, keepScrollPos, scrollToId) {
        // any expanded optional property groups will be kept expanded on wizard reload
        const expandedGroups = [];
        $('#mainPanel .wizard fieldset.wizardgroup').each(function() {
            if ($(this).find('.table_holder').is(':visible')) {
                expandedGroups.push($(this).parents('.wizardattribute').attr('id'));
            }
        });
        if (scrollToId !== undefined) {
            expandedGroups.push(scrollToId);
        }
        setTimeout(function()
        {
            var scrollPos = 0;
            if (keepScrollPos != null && keepScrollPos == true) {
                scrollPos = $("#content").scrollTop();
            }
            buildPage(key, scrollPos, scrollToId, expandedGroups);
        }, 350);
    },

    // Refresh the page when a new node is selected
    buildPage = function (key, scrollPos, scrollToId, expandedGroups) {
        // Cleanup all current CKEDITOR instances. CKEditor 5 destroy is async; wait before
        // replacing #mainPanel or a late callback can clear __xerteCke5Instances for reused ids (e.g. textarea_1).
        var destroyPromises = [];
        var ckeIds = [];
        for (var ckeName in CKEDITOR.instances) {
            if (CKEDITOR.instances.hasOwnProperty(ckeName)) {
                ckeIds.push(ckeName);
            }
        }
        for (var ci = 0; ci < ckeIds.length; ci++) {
            var ckeInst = CKEDITOR.instances[ckeIds[ci]];
            if (ckeInst && typeof ckeInst.destroy === 'function') {
                var ckeDestroy = ckeInst.destroy(true);
                if (ckeDestroy && typeof ckeDestroy.then === 'function') {
                    destroyPromises.push(ckeDestroy);
                }
            }
        }
        var runBuildPageBody = function () {
        var attributes = lo_data[key]['attributes'];

        // Get the node name
        var node_name = attributes.nodeName;
        var node_label = '';

        var menu_options = wizard_data[node_name].menu_options;
        if (menu_options.menu && menu_options.menuItem) {
            var wikiLink = menu_options.wiki != undefined ? '<a href="' + menu_options.wiki + '" target="_blank">' + '<i class="tooltipIcon iconEnabled fa fa-question-circle" title="' + language.wikiLink.$tooltip.replace('{x}', menu_options.menuItem) + '"</i></a>' : '';
            $('#pagetype').html(menu_options.menu + ' > ' + menu_options.menuItem + wikiLink);
        }
        else if (menu_options.menuItem)
        {
            // This is not a page, but a sub-page
            // Build crumb path by walking up the tree
            var crumb = menu_options.menuItem;
            var tree = $.jstree.reference("#treeview");
            var id = key;
            var node;
            var lattributes;
            var lmenu_options;
            var topmenu;
            do
            {
                var current_node = tree.get_node(id, false);
                var id = tree.get_parent(current_node);

                topmenu = false;
                lattributes = lo_data[id]['attributes'];
                // Get the node name
                node = lattributes.nodeName;
                lmenu_options = wizard_data[node].menu_options;
                if (lmenu_options.menuItem)
                {
                    crumb = lmenu_options.menuItem + ' > ' + crumb;
                }
                if (lmenu_options.menu)
                {
                    topmenu = true;
                }
            }
            while (!topmenu && id != 'treeroot');
            if (lmenu_options.menu)
            {
                crumb = lmenu_options.menu + ' > ' + crumb;
            }
            $('#pagetype').html(crumb);

        }
        else
        {
            $('#pagetype').html('');
        }

        var node_options = wizard_data[node_name].node_options;
        if (wizard_data[node_name].menu_options.label)
        {
            node_label = wizard_data[node_name].menu_options.label;
        }
		
        // Clear editor array
        textareas_options = [];
        textinputs_options = [];
        colorpickers = [];
		iconpickers = [];
        datagrids = [];
        treeSelecters = [];

        form_fields = [];
        form_id_offset = 0;
        $("#mainPanel").html("<table class=\"wizard\" border=\"0\">");

        // Build the form
        var attribute_name;
        var attribute_value;
        var attribute_label;
        // Always display name option first
        if (node_options['name'].length > 0)
        {
            attribute_name = node_options['name'][0].name;
            attribute_value = toolbox.getAttributeValue(attributes, attribute_name, node_options, key);
            if (attribute_value.found)
            {
                toolbox.displayParameter('#mainPanel .wizard', node_options['name'], attribute_name, attribute_value.value, key);
            }
            else if (node_options['name'][0].value.mandatory)
            {
                toolbox.displayParameter('#mainPanel .wizard', node_options['name'], attribute_name, node_options['name'][0].value.defaultValue, key);
            }
        }

        // Inline Quick Fill panel — resolve from node_options.all (never mutated by getGroups)
        if (key !== 'treeroot') {
            toolbox.showInlineQFGroup(key, node_name, menu_options);
        }

        if (advanced_mode || key!='treeroot' || !simple_lo_page) {
			
			function getGroups(options) {
				var groups = [];
				
				// get list of all property groups...
				for (var i = 0; i < options.length; i++) {
					if (options[i].value.type == 'group') {
						
						// remove any groups that are already created elsewhere (e.g. title.xwd adds new properties to background group that's created in basicPages.xwd)
						var temp = [];
						for (var j=0; j<options.length; j++) {
							if (j != i && options[i].name === options[j].name) {
								temp.push(j);
							}
						}
						
						if (temp.length > 0) {
							for (var j=temp.length-1; j>=0; j--) {
								options.splice(temp[j], 1);
							}
						}
						
						options[i].value.children = options[i].value.children == undefined ? [] : options[i].value.children;
						groups.push(i);
					}
				}
				
				// ...find all properties that belong to them
				// work through the groups backwards so that the most nested groups are dealt with first
				for (var i=groups.length-1; i>=0; i--) {
					if (options[groups[i]].value.children.length === 0) {
						// returns the index of all the properties in a group
						var index = $.map(options, function (obj, index) {
							if (obj.value.group == options[groups[i]].name) {
								return index;
							}
						});
						
						if (index.length > 0) {
							// remove children of groups as they are now associated with group parent
							index.sort(function(a, b) { return b - a; }); // sort high to low
							for (var j=0; j<index.length; j++) {
								options[groups[i]].value.children.unshift(options[index[j]]);
								options.splice(index[j], 1);
							}
							
						} else {
							// remove empty groups
							options.splice(groups[i], 1);
						}
					}
				}
				return options;
			}
			
            // If the main node has a label, display the node item second (unconditionaly)
            if (node_label.length > 0 && !node_options['cdata']) {
                toolbox.displayParameter('#mainPanel .wizard', node_options['normal'], node_name, '', key, "", "none", node_label);
            }

			getGroups(node_options['normal']);

            // The rest of the normal params
            for (var i = 0; i < node_options['normal'].length; i++) {
                //skip step for assistant lightbox features
                if (node_options['normal'][i].value.lightbox === "form") {
                    continue;
                }
                attribute_name = node_options['normal'][i].name;
                if (node_options['normal'][i].value.children == undefined) {
                    attribute_value = toolbox.getAttributeValue(attributes, attribute_name, node_options, key);

                    // The language attribute deserves some special treatment
                    // If the attribute exists, but the value is an empty string, replace it withe the currently chosen language
                    if (attribute_name == 'language') {
                        if (attribute_value.found && attribute_value.value == "") {
                            attribute_value.value = language.$code;
                            toolbox.setAttributeValue(key, [attribute_name], [attribute_value.value]);
                        }
                    }
                    if (attribute_value.found) {
                        toolbox.displayParameter('#mainPanel .wizard', node_options['normal'], attribute_name, attribute_value.value, key);
                    } else if (node_options['normal'][i].value.mandatory) {
                        toolbox.displayParameter('#mainPanel .wizard', node_options['normal'], attribute_name, node_options['normal'][i].value.defaultValue, key);
                    }

                } else {
                    // it's a group of properties - check each of the children to see if they exist in xml
                    var exists = false;
                    for (var j = 0; j < node_options['normal'][i].value.children.length; j++) {
                        var child_attribute_name = node_options['normal'][i].value.children[j].name;
                        var child_attribute_value = toolbox.getAttributeValue(attributes, child_attribute_name, node_options, key);
                        if (child_attribute_value.found) {
                            exists = true;
                            break;
                        } else if (node_options['normal'][i].value.children[j].value.mandatory) {
                            exists = true;
                            break;
                        }
                    }

                    // at least one of the group's children exists in xml or is mandatory so show whole group
                    if (exists == true) {
						
						groupSetUp(node_options['normal'][i], attributes, node_options, key);
						
                    }
                }
            }
			
            // Optional parameters
            // 1. Empty right panel
            $('#optionalParams').html("");
            var html = $('<div>')
                .addClass("optButtonContainer");
            var table = $('<table>'); // contains opt props specific to this page type
            var table2 = $('<table>'); // contains opt props used on all page types
            var tableLightbox = $('<table>'); //contains opt props using lightboxes
            var flashonly = $('<img>')
                .attr('src', 'editor/img/flashonly.png')
                .attr('alt', 'Flash only attribute');
            var flashonlytxt = '<img class="flash-icon" src="editor/img/flashonly.png" alt="Flash only attribute">';
            var tooltipavailable = '<i class="tooltipIcon iconEnabled fa fa-info-circle"></i>';

			getGroups(node_options['optional']);
			
            // Determine whether optional properties are used and if they are visible according to their condition
            // is optional property (or any children of group) already in project?
            for (var i = 0; i < node_options['optional'].length; i++) {
                var found = [];
                if (node_options['optional'][i].value.type == 'group') {
					found = checkGroupFound(node_options['optional'][i], attributes, node_options, key);
                }
                attribute_name = node_options['optional'][i].name;
                attribute_value = toolbox.getAttributeValue(attributes, attribute_name, node_options, key);
                if ( (attribute_value.found || $.inArray(true, found) > -1 ) && node_options['optional'][i].value.lightbox !== 'form') {
                    node_options['optional'][i].found = true;
                }
                else
                {
                    node_options['optional'][i].found = false;
                }
                var visible = true;
                if (typeof node_options['optional'][i].value.condition != "undefined") {
                    visible = parent.toolbox.evaluateCondition(node_options['optional'][i].value.condition, key);
                }
                node_options['optional'][i].visible = visible;
            }
			
            // Sort into alphabetical order in a different (cloned) object
            var sorted_options = JSON.parse(JSON.stringify(node_options));
            sorted_options['optional'].sort(function (a, b) {
                var aN = a.value.label.toLowerCase();
                var bN = b.value.label.toLowerCase();
                return (aN < bN) ? -1 : ((aN > bN) ? 1 : 0);
            });

            // First add option buttons to option panel sorted
            for (var i = 0; i < sorted_options['optional'].length; i++) {
                attribute_name = sorted_options['optional'][i].name;
                attribute_label = sorted_options['optional'][i].value.label;
                attribute_value = toolbox.getAttributeValue(attributes, attribute_name, sorted_options, key);

                if (!sorted_options['optional'][i].value.deprecated) {
                    // Create button for right panel
                    var label = attribute_label + (sorted_options['optional'][i].value.type == 'group' ? '...' : '');
					let icon = $('<i>').addClass('fa').addClass('fa-lg').addClass("xerte-icon").height(14);

                    var button = $('<button>')
                        .attr('id', 'insert_opt_' + attribute_name)
                        .addClass('btnInsertOptParam')
                        .addClass('xerte_button')
                        .click({
                                key: key,
                                attribute: attribute_name,
                                default: (sorted_options['optional'][i].value.defaultValue ? sorted_options['optional'][i].value.defaultValue : ""),
                                children: sorted_options['optional'][i].value.children,
                                lightbox: sorted_options['optional'][i].value.lightbox ?? ""
                            },
                            function (event) {
								
								function checkForOptGroup(data) {
									if (data.children != undefined) {
										// it's a group so add all children too
										for (var j = 0; j < data.children.length; j++) {
											if (!data.children[j].value.deprecated) {
												var load = (j == data.children.length - 1);
												if (data.children[j].value.children != undefined) {
													// nested group
													var temp = data.children[j].value;
													temp.key = data.key;
													temp.attribute = data.attribute;
													
													checkForOptGroup(temp);
												} else {
													parent.toolbox.insertOptionalProperty(data.key, data.children[j].name, (data.children[j].value.defaultValue ? data.children[j].value.defaultValue : ""), load, (load ? "group_" + data.attribute : ""));
												}
											}
										}
									} else {
										parent.toolbox.insertOptionalProperty(data.key, data.attribute, data.default, true, "opt_" + data.attribute);
									}
								}

                                if (event.data.lightbox !== "form") {
                                    checkForOptGroup(event.data);
                                } else {
                                    toolbox.triggerRedrawForm(event.data.attribute, event.data.key, event.data.children, 'initialize');
                                }
                            })
                        .append(icon);
                    if (sorted_options['optional'][i].value.flashonly) {
                        label += flashonlytxt;
                    }
                    if (sorted_options['optional'][i].value.tooltip) {
                        label += ' ' + tooltipavailable;
                        button.attr('title', sorted_options['optional'][i].value.tooltip);
                    }
                    // If group, see if any of the individual items have a tooltip
                    // 19/03/26 agreed to turn this off as the compiled tooltips can get confusing quickly
                    /*if (sorted_options['optional'][i].value.type == 'group') {
                        var tooltip_txt = "";
                        for (var j = 0; j < sorted_options['optional'][i].value.children.length; j++) {
                            if (sorted_options['optional'][i].value.children[j].value.tooltip) {
                                if (tooltip_txt.length > 0)
                                    tooltip_txt += "\n";
                                tooltip_txt += sorted_options['optional'][i].value.children[j].value.label + ": " + sorted_options['optional'][i].value.children[j].value.tooltip;
                            }
                        }
                        if (tooltip_txt.length > 0) {
                            if (button.attr('title') != undefined) {
                                // a tooltip icon has already been added so don't add another - just add to the title text
                                button.attr('title', button.attr('title') + '\n' + tooltip_txt);
                            } else {
                                label += ' ' + tooltipavailable;
                                button.attr('title', tooltip_txt);
                            }
                        }
                    }*/
                    button.append(label);


                    if (sorted_options['optional'][i].visible) {
                        if (sorted_options['optional'][i].found) {
                            // Add disabled button to right panel
                            button.prop('disabled', false)
                                .addClass('enabled')
                                .hide();

                        } else {
                            // Add enabled button to the right panel
                            button.prop('disabled', false)
                                .addClass('enabled');
                        }
                        var tablerow = $('<tr>')
                            .append($('<td>')
                                .append(button));
                        if (sorted_options['optional'][i].value.subgroup === 'assistant') {
														icon.addClass('fa-wand-magic');
                            tableLightbox.append(tablerow);
                        } else {
														icon.addClass('fa-plus-circle');
                            if (sorted_options['optional'][i].value.common) {
                                // chapter folders don't share general optional properties with pages
                                if (node_name != "chapter") {
                                    table2.append(tablerow);
                                }
                            } else {
                                table.append(tablerow);
                            }

                        }
                    }
                }
            }

            //Used to make layout optional properties panel top-level title dynamic, since it switches depending on which table(s) are present
            var optionaltitle = language.optionalPropHTML ? language.optionalPropHTML.$label : "Optional Properties";
            var assistantTitle = language.optionalAssistantPropHTML && language.optionalAssistantPropHTML.$general ? language.optionalAssistantPropHTML.$general : "Assistants";

            if (tableLightbox.find("tr").length > 0) {
                $("#optional_title").html(assistantTitle);
                html.append(tableLightbox);
            } else {
                $("#optional_title").html(optionaltitle);
            }

            if (table.find("tr").length > 0) {
                if (tableLightbox.find("tr").length > 0) {
                    var optionaltitlerow = $('<tr>')
                        .append('<td class="optMainTitle">' + (language.optionalPropHTML ? language.optionalPropHTML.$label : "Optional Properties") + '</td>');

                    if (menu_options.menu != undefined) {
                        var tablerow = $('<tr>')
                            .append('<td class="optPropTitle">' + menu_options.menuItem + '</td>');
                        table.prepend(tablerow);
                    }

                    table.prepend(optionaltitlerow);
                }

                html.append(table);
            }

            if (table2.find("tr").length > 0) {
                var tablerow = $('<tr>');
                if (templateframework != 'site') {
                    tablerow.append('<td class="optPropTitle">' + (language.optionalPropHTML && language.optionalPropHTML.$general ? language.optionalPropHTML.$general : "General") + '</td>');
                }
                table2.prepend(tablerow);
                html.append(table2);
            }


            if (node_options['optional'].length > 0) {
                $('#optionalParams').append(html);
            }

            // Add optional property values to main panel in the order they have in the xwd
            for (var i = 0; i < node_options['optional'].length; i++)
            {
                attribute_name = node_options['optional'][i].name;
                attribute_label = node_options['optional'][i].value.label;
                attribute_value = toolbox.getAttributeValue(attributes, attribute_name, node_options, key);

                if (node_options['optional'][i].found) {
                    // Add parameter to the wizard
                    if (node_options['optional'][i].value.type != 'group') {
                        if (node_options['optional'][i].visible) {
                            toolbox.displayParameter('#mainPanel .wizard', node_options['optional'], attribute_name, attribute_value.value, key);
                        }
                    } else {
                        if (node_options['optional'][i].visible) {
							groupSetUp(node_options['optional'][i], attributes, node_options, key);
							
                        }
                    }
                }
            }


            $('#languagePanel').html("<hr><table class=\"wizard\" border=\"0\">");
            // languageOptons
            var nrlanguageoptions = 0;
            for (var i = 0; i < node_options['language'].length; i++) {
                attribute_name = node_options['language'][i].name;
                attribute_value = toolbox.getAttributeValue(attributes, attribute_name, node_options, key);
                if (attribute_value.found) {
                    toolbox.displayParameter('#languagePanel .wizard', node_options['language'], attribute_name, attribute_value.value, key);
                    nrlanguageoptions++;
                }
				else if (node_options['language'][i].value.mandatory)
				{
					toolbox.displayParameter('#languagePanel .wizard', node_options['language'], attribute_name, node_options['language'][i].value.defaultValue, key);
                    nrlanguageoptions++;
				}
            }

            if (nrlanguageoptions > 0) {
                // Enable Advanced settings
                if (defaultLanguage) {
                    $('#languagePanel').show();
                    $('#languagePanel div.inputtext').attr('contenteditable', 'true');
                } else {
                    $('#languagePanel').hide();
                }
                $('#language_cb_span').switchClass("disabled", "enabled");
                $('#language_cb').removeAttr("disabled");
                $('#language_cb').prop('checked', defaultLanguage);
            }
            else
            {
                $('#language_cb_span').switchClass("enabled", "disabled");
                $('#language_cb').prop("disabled", true);
            }
        }

        // Extra insert buttons
        // Start with the current level, and work your way up to rootlevel
        var tree = $.jstree.reference("#treeview");
        var currkey = key;
        var hr_drawn = false;
        $('#insert_subnodes').html("");
        var subnodes = $('<div>').
            addClass('newNodesContainer');
        var subnodes_present = false;
        var advsubnodes_present = false;
        while (currkey != 'treeroot')
        {
            var currItem = lo_data[currkey]['attributes'].nodeName;
            var new_nodes = wizard_data[currItem].new_nodes;
            if (new_nodes.length > 0)
            {
                // There are nodes for this level
                var new_nodes_default = wizard_data[currItem].new_nodes_defaults;
                if (!hr_drawn)
                {
                    subnodes.append("<hr>");
                    hr_drawn = true;
                    subnodes_present = true;
                }
                // Display the level, i.e. the name of the current node
                var currItemName;
                if (wizard_data[currItem].menu_options.menuItem)
                    currItemName = wizard_data[currItem].menu_options.menuItem;
                var label = currItemName;
                if (lo_data[currkey]['attributes'].name)
                    label = lo_data[currkey]['attributes'].name;


                var advlevel = $('<div>')
                    .addClass('advNewNodesLevel')
                    .append($('<hr>'));


                var level = $('<div>')
                    .addClass('newNodesLevel');

                var leveltitle = $('<div>')
                        .addClass('newNodesTitle');
                if (tree.get_parent(currkey) == 'treeroot')
                {
                    leveltitle.attr('id', 'mainleveltitle');
                }
                leveltitle = leveltitle.append(label);
                level = level.append(leveltitle);

                var advnodes_level = false;
                // Weird, the flash editor showed the nodes in reversed order
                for (var i=new_nodes.length-1; i>=0; i--)
                {
                    var item = new_nodes[i];
                    var itemname = item;
                    if (wizard_data[item].menu_options.menuItem)
                        itemname = wizard_data[item].menu_options.menuItem;
                    var buttonlabel = language.newLink.$label;
                    var pos = buttonlabel.indexOf('{i}');
                    if (pos >= 0)
                        buttonlabel = buttonlabel.substr(0, pos) + itemname + buttonlabel.substr(pos+3) + "...";
                    var button = $('<button>')
                        .addClass('btnNewNode')
                        .addClass('editorbutton')
                        .attr('type', 'button')
                        .attr('id',  'add_'+item)
                        .click({key: currkey, node: item, defaultnode: new_nodes_default[i]}, function(event){
                            addSubNode(event);
                        })
                        //.append($('<img>').attr('src', 'editor/img/insert.png').height(14))
                        .append($('<i>').addClass('fa').addClass('fa-plus-circle').addClass("fa-lg").addClass("xerte-icon").height(14))
                        .append(buttonlabel);


                    if (wizard_data[item].menu_options.advanced === 'true')
                    {
                        advlevel.append(button)
                            .append("<br>");
                        advnodes_level = true;
                        advsubnodes_present = true;
                    }
                    else
                    {
                        level.append(button)
                            .append("<br>");
                    }

                }
                subnodes.append(level);
                if (advnodes_level)
                {
                    subnodes.append(advlevel);
                }
            }
            currkey = tree.get_parent(currkey);
        }
        if (subnodes_present)
        {
            // There are newNodes
            $('#insert_subnodes').append(subnodes);

            if (advsubnodes_present)
            {
                // Enable Advanced settings
                if (defaultAdvanced) {
                    $('.advNewNodesLevel').show();
                }
                else
                {
                    $('.advNewNodesLevel').hide();
                }
                $('#advanced_cb_span').switchClass("disabled", "enabled");
                $('#advanced_cb').removeAttr("disabled");
                $('#advanced_cb').prop('checked', defaultAdvanced);
            }
            else
            {
                // Hide the advanced panel and disable check box
                $('#advanced_cb_span').switchClass("enabled", "disabled");
                $('#advanced_cb').attr("disabled", "disabled");
                $('#advanced_cb').prop('checked', defaultAdvanced);
                $('.advNewNodesLevel').hide();
            }
        }

        //finally, do the help, if it exists...
        if (wizard_data[node_name].info.length > 0)
        {
            $('#info').html(wizard_data[node_name].info);
        }
        else
        {
            $('#info').html("");
        }

        toolbox.convertTextAreas();
        toolbox.convertTextInputs();
        toolbox.sizeInlineQFPanel($('#mainPanel .qf-inline-row'));
        toolbox.convertColorPickers();
		toolbox.convertIconPickers();
        toolbox.convertDataGrids();
        toolbox.convertTreeSelect();
		
		// make buttons appear disabled when the node can't be duplicated / deleted
		$("#copy_button, #delete_button").removeClass("disabled");
		
		if (menu_options.duplicate == "false") {
			$("#copy_button").addClass("disabled");
		}
		
		if (menu_options.remove == "false") {
			$("#delete_button").addClass("disabled");
		}

        // keep the currently expanded groups expanded
        for (let i=0; i<expandedGroups.length; i++) {
            const $expandedGroup = $('#' + expandedGroups[i]);
            if ($expandedGroup.find('fieldset.wizardgroup').length > 0) {
                $expandedGroup
                    .find('fieldset.wizardgroup:not(.wizardnestedgroup)').removeClass('collapsed')
                    .find('.legend_label:eq(0) .minMaxIcon').removeClass('fa-caret-down').addClass('fa-caret-up');

                $expandedGroup
                    .find('.table_holder:eq(0)').slideDown(0, toolbox.resizeDataGrids);
            }
        }

        // And finally, scroll to the scrollPos, or place scrollToId (if defined) into view
        if (scrollToId === undefined) {
            setTimeout(function () {
                $('#content').animate({scrollTop: scrollPos});
            }, 50);
        }
        else {
            setTimeout( function(){
                $("#" + scrollToId)[0].scrollIntoView();
            });
        }

        toolbox.scrollTop = scrollPos;

        // Make sure subpanels are visible
        $("#subPanels").show();
		
		// remove any property groups that are empty because of conditions
		// now groups can be nested, this is done backwards to make sure parent group is removed if all of the child groups have been removed
		$($('.wizardgroup .wizardgroup_table').get().reverse()).each(function() {
			if ($(this).find('tr').length == 0) {
				$(this).parents('.wizardattribute')[0].remove();
			}
		});
        };
        if (destroyPromises.length) {
            Promise.all(destroyPromises).then(runBuildPageBody, runBuildPageBody);
        } else {
            runBuildPageBody();
        }
    },

	groupSetUp = function(group, attributes, node_options, key) {
		toolbox.displayGroup('#mainPanel .wizard', group.name, group.value, key);

		// group children aren't sorted into alphabetical order - they appear in order taken from xml
		var groupChildren = group.value.children;

		for (var j = 0; j < groupChildren.length; j++) {

			// set up a nested group
			if (groupChildren[j].value.type == 'group') {
				var foundGroup = checkGroupFound(groupChildren[j], attributes, groupChildren, key);
				if ($.inArray(true, foundGroup) > -1) {
					groupChildren[j].found = true;
				}

				var visible = true;
				if (typeof groupChildren[j].value.condition != "undefined") {
					visible = parent.toolbox.evaluateCondition(groupChildren[j].value.condition, key);
				}
				groupChildren[j].visible = visible;
				groupSetUp(groupChildren[j], attributes, node_options, key);

			// display a parameter within this group
			} else {
				var tableOffset = (group.value.cols ? j % parseInt(group.value.cols, 10) : '');

				if (toolbox.getAttributeValue(attributes, groupChildren[j].name, node_options, key).found == true || !groupChildren[j].value.deprecated) {
					toolbox.displayParameter(
						'#mainPanel .wizard #groupTable_' + group.name + ((tableOffset == '' || tableOffset == 0) ? '' : '_' + tableOffset),
						groupChildren,
						groupChildren[j].name,
						(toolbox.getAttributeValue(attributes, groupChildren[j].name, node_options, key).found ? toolbox.getAttributeValue(attributes, groupChildren[j].name, node_options, key).value : groupChildren[j].value.defaultValue),
						key
					);
				}
			}
		}
	},
	
	checkGroupFound = function(group, attributes, node_options, key)
	{
		var found = [];
		var groupChildren = group.value.children;
        for (var j = 0; j < groupChildren.length; j++) {
            if (groupChildren[j].value.type == 'group') {
                // it's a nested group so check inside this too
                $.merge(found,checkGroupFound(groupChildren[j], attributes, node_options, key));
            } else {
                var child_value = toolbox.getAttributeValue(attributes, groupChildren[j].name, node_options, key);
                found.push(child_value.found);
            }
        }

        return found;
	}

    addAINodeToTree = function(key, pos, nodeName, xmlData, tree, select, addChildren = false) {
        try {
            //Immediately return when root node is CDATA
            if(xmlData.nodeType === Node.CDATA_SECTION_NODE){
                return;
            }

            var lkey = parent.tree.generate_lo_key();
            var attributes = {nodeName: nodeName, linkID : 'PG' + new Date().getTime()};
            var extranodes = addChildren;

            $(xmlData.attributes).each(function() {
                attributes[this.name] = this.value;
            });
            lo_data[lkey] = {};
            lo_data[lkey]['attributes'] = attributes;

            // Handling node data for text and CDATA sections
            if (xmlData.firstChild) {
                if (xmlData.firstChild.nodeType === 3 || xmlData.firstChild.nodeType === 4) { // Text or CDATA Section
                    lo_data[lkey]['data'] = xmlData.firstChild.data;
                } else if (xmlData.firstChild.nodeType === 1) { // Element Node
                    extranodes = true;
                }
            }

            // Build the JSON object for the treeview
            var treeLabel = nodeName;
            if (xmlData.attributes['name']) {
                treeLabel = xmlData.attributes['name'].value;
            } else {
                if (wizard_data[treeLabel] && wizard_data[treeLabel].menu_options && wizard_data[treeLabel].menu_options.menuItem) {
                    treeLabel = wizard_data[treeLabel].menu_options.menuItem;
                }
            }


            // Add icons to the node, all should be switched off
            var hiddenIcon = toolbox.getExtraTreeIcon(lkey, "hidden", false);
            var passwordIcon = toolbox.getExtraTreeIcon(lkey, "password", false);
            var standaloneIcon = toolbox.getExtraTreeIcon(lkey, "standalone", false);
            var unmarkIcon = toolbox.getExtraTreeIcon(lkey, "unmark", false);
            var advancedIcon = toolbox.getExtraTreeIcon(lkey, "advanced", simple_mode && template_sub_pages.indexOf(nodeName) == -1);

            treeLabel = '<span id="' + lkey + '_container">' + unmarkIcon + hiddenIcon + passwordIcon + standaloneIcon + advancedIcon + '</span><span id="' + lkey + '_text">' + treeLabel + '</span>';
            var this_json = {
                id: lkey,
                text: treeLabel,
                type: nodeName,
                state: {
                    opened: true
                }
            };

            // Add a safety check before calling validateInsert
            if (wizard_data[nodeName] && wizard_data[nodeName]['menu_options']) {
                // add nodes, skip validation for CDATA nodes
                if (validateInsert(key, nodeName, tree)) {
                    var newKey = tree.create_node(key, this_json, pos, function () {
                        if (select) {
                            tree.deselect_all();
                            tree.select_node(lkey);
                        }
                    });
                }
            } else {
                console.log("Invalid wizard data for node:", nodeName);
                throw new Error ("Invalid wizard data for node: " + nodeName);
            }

            // Any children to add
            if (extranodes) {
                $.each(xmlData.childNodes, function(nr, child) {
                    if (child.nodeType == 1) { // Element Nodes
                        addAINodeToTree(lkey, 'last', child.nodeName, child, tree, false, addChildren);
                    }
                });
            }
        } catch (error) {
            console.log('Error occurred:', error);
            throw error;
        }

    },

    addNodeToTree = function(key, pos, nodeName, xmlData, tree, select, addChildren =  false)
    {
        var lkey = parent.tree.generate_lo_key();
        var attributes = {nodeName: nodeName, linkID : 'PG' + new Date().getTime()};
        var extranodes = addChildren;
        $(xmlData.attributes).each(function() {
            attributes[this.name] = this.value;
        });
        lo_data[lkey] = {};
        lo_data[lkey]['attributes'] = attributes;
        if (xmlData.firstChild)
        {
            if(xmlData.firstChild.nodeType == 3)  // becomes a cdata-section
            {
                lo_data[lkey]['data'] = xmlData.firstChild.data;
            }
            else if (xmlData.firstChild.nodeType == 1) // extra node
            {
                extranodes = true;
            }
        }
        // Build the JSON object for the treeview
        // For version 3 jsTree

        var treeLabel = nodeName;
        if (xmlData.attributes['name'])
        {
            treeLabel = xmlData.attributes['name'].value;
        }
        else
        {
            if (wizard_data[treeLabel].menu_options.menuItem)
                treeLabel = wizard_data[treeLabel].menu_options.menuItem;
        }
        // Add icons to the node, all should be switched off
        // Create node text based on xml, do not use text of original node, as this is not correct
        var hiddenIcon = toolbox.getExtraTreeIcon(lkey, "hidden", false);
        var passwordIcon = toolbox.getExtraTreeIcon(lkey, "password", false);
        var standaloneIcon = toolbox.getExtraTreeIcon(lkey, "standalone", false);
        var milestoneIcon = toolbox.getExtraTreeIcon(lkey, "milestone", false);
        var unmarkIcon = toolbox.getExtraTreeIcon(lkey, "unmark", false);
		var advancedIcon = toolbox.getExtraTreeIcon(lkey, "advanced", simple_mode && !disable_advanced && template_sub_pages.indexOf(nodeName) == -1);

        var treeLabel = '<span id="' + lkey + '_container">' + unmarkIcon + hiddenIcon + milestoneIcon + passwordIcon + standaloneIcon + advancedIcon + '</span><span id="' + lkey + '_text">' + treeLabel + '</span>';
        var this_json = {
            id : lkey,
            text : treeLabel,
            type : nodeName,
            state: {
                opened: true
            }
        }
        // Add the node
        if (validateInsert(key, nodeName, tree))
        {
            var newkey = tree.create_node(key, this_json, pos, function(){
                if (select) {
                    tree.deselect_all();
                    tree.select_node(lkey);
                }
            });
        }
        // Any children to add
        if (extranodes)
        {
            $.each(xmlData.childNodes, function(nr, child) {   // Was children
                if (child.nodeType == 1)
                {
                    addNodeToTree(lkey,'last',child.nodeName,child,tree,false, addChildren);
                }
            });
        }
    },

    addSubNode = function (event)
    {
        var tree = $.jstree.reference("#treeview");
        var node = tree.get_node(event.data.key, false);
        var nodeName = event.data.node;
        var xmlData = $.parseXML(event.data.defaultnode);
        // Parse the attributes and store in the data store
        addNodeToTree(event.data.key,'last',nodeName,xmlData.firstChild,tree,true);

    },

    addNode = function(selectedItem, mode)
    {
        var tree = $.jstree.reference("#treeview");
        var ids = tree.get_selected();
        var id;
        var pos;
        if (mode == 'before' || mode == 'after')
        {
            if(!ids.length) {
                pos='last';
            }
            else
            {
                id = ids[0];

                if (id == 'treeroot')
                {
                    pos = 'first';
                }
                else
                {
                    while (tree.get_parent(id) != 'treeroot')
                        id = tree.get_parent(id);

                    // Walk and count children of 'treeroot' to figure out pos
                    var i = 0;
                    $.each(tree.get_children_dom('treeroot'), function () {
                        if (this.attributes['id'].nodeValue == id)
                            pos = i;
                        i++;
                    });
                    if (mode == 'after')
                        pos++;
                }
            }
        }
        else
        {
            // Insert at last node, id is 'treeroot' and pos is 'last'
            pos = 'last';
        }

        var node = tree.get_node('treeroot', false);
        var nodeName = selectedItem;
        var key = parent.tree.generate_lo_key();
        var extranodes = false;

        for (i=0; i<wizard_data[topLevelObject].new_nodes.length; i++)
        {
            if (selectedItem == wizard_data[topLevelObject].new_nodes[i])
                break;
        }
        if (i >= wizard_data[topLevelObject].new_nodes.length)
            return; // not found!!
        var xmlData = $.parseXML(wizard_data[topLevelObject].new_nodes_defaults[i]).firstChild;

        addNodeToTree('treeroot',pos,nodeName,xmlData,tree,true);
    },

    ai_content_generator = function(aiSettings, constructorObject) {
        return new Promise((resolve, reject) => {
            try {
                var tree = $.jstree.reference("#treeview");
                // Show wait icon
                $('body').css("cursor", "wait")
                $('.featherlight').css("cursor", "wait")
                $('.featherlight-content').css("cursor", "wait")
                //todo move over to aiSettings instead of current.
                //todo also ensure aiAPI extracts settings from aiSettings
                $.ajax({
                    url: "editor/ai/aiAPI.php",
                    type: "POST",
                    data: {
                        type: aiSettings['type'],
                        language: aiSettings['language'],
                        prompt: constructorObject,
                        api: aiSettings['modelSelection'],
                        url: aiSettings['fullUrl'],
                        textSnippet: aiSettings['textSnippet'],
                        context: aiSettings['sourceContext'],
                        assistantPrompt: aiSettings['assisstantPrompt'],
                        baseUrl: aiSettings['baseUrl'],
                        useCorpus: aiSettings['useCorpus'],
                        contextScope: aiSettings['contextScope'],
                        modelTemplate: aiSettings['modelTemplate'],
                        fileList: aiSettings['fileList'],
                        useLoInCorpus: aiSettings['loSettings']['useLoInCorpus'],
                        restrictCorpusToLo: aiSettings['loSettings']['restrictCorpusToLo']
                    },
                    success: function(data) {
                        try {
                            xml_to_xerte_content(data, aiSettings['key'], 'last', tree, parent, 'ai');
                            $.featherlight.close();
                        } catch (error) {
                            console.log('Error occurred in success callback:', error);
                            reject(error);
                        }
                    },
                    error: function(jqXHR, textStatus, errorThrown) {
                        // Handle any errors from the AJAX request and reject the promise
                        console.error("AJAX request failed:", textStatus, errorThrown);
                        reject(new Error(`AJAX error: ${textStatus}`)); // Reject with an error
                    }
                });
            } catch (error) {
                console.error("Error occurred in ai_content_generator:", error);
                reject(error); // Reject the promise with the caught error
            }
        });
    };

    savepreviewPromise = function (timeoutMs = 120000) {
        // If the legacy flag makes the save a no-op, resolve immediately
        if (typeof merged !== 'undefined' && merged == true) {
            return Promise.resolve('skipped');
        }

        return new Promise((resolve, reject) => {
            // Only match the specific AJAX fired by savepreviewasync
            //todo timo look at this later.
            const matches = (s) => {
                if (!s) return false;
                const url = (s.url || '').toString();
                const method = (s.type || s.method || 'GET').toUpperCase();
                if (!/editor\/upload\.php(?:\?|$)/.test(url)) return false;
                if (method !== 'POST') return false;

                const dataStr = typeof s.data === 'string' ? s.data : $.param(s.data || {});
                if (!/(^|&)fileupdate=0(&|$)/.test(dataStr)) return false;

                // Extra safety: ensure it's for the current preview file if available
                if (typeof previewxmlurl !== 'undefined') {
                    const encoded = encodeURIComponent(previewxmlurl);
                    if (dataStr.indexOf('filename=' + encoded) === -1) return false;
                }
                return true;
            };

            let timer;
            const cleanup = () => {
                $(document).off('ajaxSuccess', onSuccess);
                $(document).off('ajaxError', onError);
                clearTimeout(timer);
            };

            const onSuccess = (e, jqXHR, settings) => {
                if (!matches(settings)) return;
                cleanup();
                resolve(); // no payload needed
            };

            const onError = (e, jqXHR, settings, thrown) => {
                if (!matches(settings)) return;
                cleanup();
                reject(thrown || new Error('Preview save failed'));
            };

            // Listen first so we can't miss the event
            $(document).on('ajaxSuccess', onSuccess);
            $(document).on('ajaxError', onError);

            // Timeout guard
            timer = setTimeout(() => {
                cleanup();
                reject(new Error('Timed out waiting for preview save'));
            }, timeoutMs);

            // Kick off the legacy async save
            savepreviewasync(true);
        });
    };

    quick_fill = function(event, node_type, parameters) {
        return new Promise((resolve, reject) => {
            try {
                var tree = $.jstree.reference("#treeview");
                // Show wait icon
                $('body').css("cursor", "wait");
                // Debug: console.log("Start Quick Fill process, please wait...");
                var apiBase = (typeof rest_api_url !== 'undefined' && rest_api_url) ? rest_api_url : 'website_code/api/v1/index.php';
                $.ajax({
                    url: apiBase + "?route=editor/quickfill",
                    type: "POST",
                    dataType: "json",
                    data: {
                        type: node_type,
                        parameters: parameters,
                    },
                    success: function(resp) {
                        var payload = (resp && resp.ok === true && resp.data) ? resp.data : resp;
                        try {
                            // xml_to_xerte_content still has the legacy Quick Fill setup/contract:
                            // a JSON string containing { status, result }. jQuery has
                            // already decoded the REST response, so re-encode its payload.
                            xml_to_xerte_content(JSON.stringify(payload), event.data.key, 'last', tree, parent, 'quickfill');
                            $.featherlight.close();
                            resolve(payload);
                        } catch (error) {
                            console.log('Error occurred in success callback:', error);
                            reject(error);
                        }
                    },
                    error: function(jqXHR, textStatus, errorThrown) {
                        // Handle any errors from the AJAX request and reject the promise
                        console.error("AJAX request failed:", textStatus, errorThrown);
                        $('body').css("cursor", "default");
                        reject(new Error(`AJAX error: ${textStatus}`)); // Reject with an error
                    }
                });
            } catch (error) {
                console.error("Error occurred in quick_fill:", error);
                reject(error); // Reject the promise with the caught error
            }
        });
    };

img_search_and_help = function(query, api, url, interpretPrompt, overrideSettings, settings, key, name, loLang){
        $('body').css("cursor", "wait");
		let input_type = "checkbox";
		let image_data;
		if(settings['ishButton']) {
				input_type = "radio";
		}

        let image_preview = $(`<div class=\"img_search_preview\"><div class=\"img_search_loading\">${language.imageSelection.imgLoadingText}</div></div>`);
        let keepClicked = false;
        let selection_window = $.featherlight(image_preview, {
            closeOnClick: false,
            beforeClose: function() {
                    if (keepClicked) return true;

                    let $boxes = image_preview.find("input[type='" + input_type + "']");
                    let allIndices = $.makeArray($boxes).map(cb => +cb.value);
                    let keptIndices = $.makeArray($boxes)
                        .filter(cb => cb.checked)
                        .map(cb => +cb.name);

                    if (allIndices.length==1){
                        keptIndices = allIndices;
                    }

                    // if they’d checked something, ask whether to keep them
                    let toDelete;
                        if (keptIndices.length) {
                            let keep = confirm(`${language.imageSelection.closeWindowWithSelectionsMsg1} ${keptIndices.length} \n\n ${language.imageSelection.closeWindowWithSelectionsMsg2}\n${language.imageSelection.closeWindowWithSelectionsMsg3}`);
                            toDelete = keep
                                ? allIndices.filter(i => keptIndices.indexOf(i) === -1)
                                : allIndices;
                        }
                        else {
                            // nothing checked → just delete everything
                            toDelete = allIndices;
                        }

                        // send the cleanup
                        let form = new FormData();
                        toDelete.forEach(i => form.append("indices_to_delete[]", i));
                        navigator.sendBeacon(
                            "editor/imagesearchandhelp/imgSelection.php",
                            form
                        );

                        return true;  // now let the lightbox close
                    }
				});
				image_preview = $(".img_search_preview");
        $.ajax({
            url: "editor/imagesearchandhelp/imgSHAPI.php",
            type: "POST",
            data: {query: query, api: api, target: url, textApi: settings['textApi'],interpretPrompt: interpretPrompt, overrideSettings: overrideSettings, settings: settings, language: loLang},
            success: function(data_json) {
								image_preview.find(".img_search_loading").remove();
								let header = $("<h1>" + language.imageSelection.title + "</h1>");
								image_data = typeof data_json === "string" ? JSON.parse(data_json) : data_json;
								if (image_data.status === "error") {
									image_preview.text(language.imageSelection.retrievalError || "An error occurred while retrieving image results.");
									return;
								}
								image_preview.append(header);
								let image_preview_images = $("<div class=\"image_preview_images\"></div>");
								image_preview.append(image_preview_images);
								let submit_button = $("<input type=\"submit\" value=\"" + language.imageSelection.keepButtonText + "\">").click(function() {
                                        keepClicked = true;
										let indices_to_delete = [];
										let indices_selected = [];
										for(let input of $.makeArray(image_preview.find("input[type=\"" + input_type + "\"]"))){
												if(!input.checked){
														indices_to_delete.push(+input.value);
												}else {
														indices_selected.push(+input.value);
												}
										}
										$.ajax({
												url: "editor/imagesearchandhelp/imgSelection.php",
												type: "POST",
												data: {indices_to_delete: indices_to_delete},
												success: function(data){
                                                        alert(`${language.imageSelection.imageSavedSuccessMsg}`);
														selection_window.close();
														if(settings['ishButton']) {

                                                            toolbox.setAttributeValue(key ,[name], [image_data.paths[indices_selected[0]]]);
                                                            savepreviewPromise();

                                                            toolbox.triggerRedrawPage(key);
														}
												},
												error: function(xhr, status, error){
														console.log("Error deleting images: ", error);
                                                    alert(`${language.imageSelection.deletionError}`);
												},
                                                complete: function() {
                                                    $.featherlight.close();
                                                }
										});
								});
								image_preview.append("<br>").append(submit_button);
								image_preview_images.height($(".img_search_preview").innerHeight() - submit_button.outerHeight(true) - header.outerHeight(true));

                                image_preview.css("position", "relative");

								$(window).on("resize", function() {
										let width = ($(".img_search_preview .image_preview_images").innerWidth()/5) - 20 /*padding*/ - credits_button_width;
										image_preview_images.height($(".img_search_preview").innerHeight() - submit_button.outerHeight(true) - header.outerHeight(true));
										$(".img_search_preview").find(".img_search_preview_image").each(function() {
												this.width = width;
												$(this).css("max-height", image_preview_images.height()/2);
										});
								});
								
								let credits_button_width = 0;
                                if (image_data.paths.length === 0) {
                                    let no_image_text = "<div>" + language.imageSelection.noImagesReturnedMsg + "<div>";
                                    image_preview_images.append(no_image_text);
                                }
								for(let i = 0; i < image_data.paths.length; i++){
                                    let image_url = image_data.paths[i];
                                    let select_input = $("<input type=\"" + input_type + "\" id=\"check" + i + "\" name=\"image\" value=\"" + i + "\">");
                                    let image = $('<img class="img_search_preview_image">');
                                    image.attr("src", image_url);
                                    image.attr("title", image_data.credits[i]);
                                    // Small wrapper that becomes the positioning context for the button
                                    let frame = $('<span class="img_frame"></span>').append(image);
                                    let label = $('<label for="check' + i + '"></label>').append(frame);
                                    let container = $('<div class="img_search_container"></div>');
                                    image_preview_images.append(container);
                                    container.append(select_input).append(label);

                                    //Button to enlarge the image
                                    let enlarge_button = $(
                                        '<button title="' + language.imageSelection.imgEnlargeCornerBtn + '" type="button" class="enlarge_button">' +
                                        '<i class="fa fa-lg fa-search xerte-icon"></i>' +
                                        '</button>'
                                    ).on("click", function (e) {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        $.featherlight({image:image_url});
                                    });

                                    //Button to copy the credits/copyright information for a specific image
                                    let copy_credits_button = $(
                                        '<button title="'+ language.imageSelection.imgCopyrightToClipboardBtn +'" type="button" class="copy_credits_button">' +
                                        '<i class="fa fa-copyright xerte-icon"></i>' +
                                        '</button>'
                                    ).on("click", function (e) {
                                        e.preventDefault();
                                        e.stopPropagation();

                                        navigator.clipboard.writeText(image_data.credits[i]).then(function () {
                                            let copied_notice = $('<span class="copied_notice">'+ language.imageSelection.imgCopyrightToClipboardNotice +'</span>');

                                            frame.append(copied_notice);

                                            setTimeout(function () {
                                                copied_notice.fadeOut(200, function () {
                                                    $(this).remove();
                                                });
                                            }, 1500);
                                        });
                                    });

                                    frame.append(copy_credits_button);
                                    frame.append(enlarge_button);

										image.on("load", function () {
												let width = ($(".img_search_preview .image_preview_images").innerWidth()/5) - 20 /*padding*/ - credits_button_width;
												this.width = width;
												$(this).css("max-height", image_preview_images.height()/2);
										});
								}
								$(window).on("resize", function() {
										let width = ($(".img_search_preview .image_preview_images").innerWidth()/5) - 20 /*padding*/ - credits_button_width;
										//let width = ($(".img_search_preview").innerWidth()-20*5/*padding inline*/)/5;
										$(".img_search_preview").find(".img_search_preview_image").each(function() {
												this.width = width;
										});
								});
            },
            error: function(xhr, status, error) {
                console.error("Error retrieving image results:", error);
								image_preview.find(".img_search_loading").remove();
								image_preview.text(language.imageSelection.retrievalError || "An error occurred while retrieving image results.");
            },
            complete: function() {
                // This function runs after the AJAX request completes (whether success or error)
                $('body').css("cursor", "default");
                // Debug: console.log("Image API request completed.");
            }
        });
        },


    validateInsert = function(key, newNode, tree)
    {
        if (wizard_data[newNode]['menu_options'].max)
        {
            var max = wizard_data[newNode]['menu_options'].max;
            var children = tree.get_children_dom(key);
            var numNodes =0;
            for (var i=0; i<children.length; i++) {
                if (lo_data[children[i].id].attributes.nodeName == newNode) {
                    numNodes++;
                    if (max == numNodes) {
                        var mesg = language.Alert.validate.max.prompt;
                        var pos = mesg.indexOf("{m}");
                        mesg = mesg.substr(0, pos) + max + mesg.substr(pos + 3, mesg.length);
                        pos = mesg.indexOf("{i}");
                        mesg = mesg.substr(0, pos) + wizard_data[newNode]['menu_options'].menuItem + mesg.substr(pos + 3, mesg.length);
                        // ensure the alert only shows once (quick fill can otherwise trigger multiple alerts)
                        if (!validateInsert._shown) {
                            validateInsert._shown = {};
                        }
                        if (!validateInsert._shown[mesg]) {
                            validateInsert._shown[mesg] = true;
                            alert(mesg);
                            setTimeout(function () {
                                delete validateInsert._shown[mesg];
                            }, 0);
                        }
                        return false;
                    }
                }
            }
        }
        if (wizard_data[lo_data[key].attributes.nodeName]['menu_options'].mixedContent === "false")
        {
            var children = tree.get_children_dom(key);
            for (var i=0; i<children.length; i++)
            {
                if (lo_data[children[i].id].attributes.nodeName != newNode)
                {
                    // title is in language.Alert.validate.mixedcontent.$title
                    alert(language.Alert.validate.mixedcontent.prompt);
                    return false;
                }
            }
        }
        return true;
    },
    // Build the tree once the data has loaded
    build = function (xml) {
        var xmlData = $.parseXML(xml);
        topLevelObject = xmlData.childNodes[0].nodeName;
        let allChildPages = [];
        var tree_json = toolbox.build_lo_data($(xmlData).find(topLevelObject), null),

        create_node_type = function (page_name, children) {
            // clone children
            var lchildren = children.slice();

            // Check defaults, and see whether there are children, that are NOT new_nodes
            // As an example see tableData within table
            for (var i=0; i<wizard_data[topLevelObject].new_nodes.length; i++)
            {
                if (page_name == wizard_data[topLevelObject].new_nodes[i])
                    break;
            }
            if (i < wizard_data[topLevelObject].new_nodes.length)
            {
                var xmlData = $.parseXML(wizard_data[topLevelObject].new_nodes_defaults[i]).firstChild;
                $.each(xmlData.childNodes, function(j, child)       // Was children
                {
                    if (child.nodeType == 1)
                    {
                        for (var i=0; i<lchildren.length; i++)
                        {
                            if (lchildren[i] == child.nodeName)
                                break;
                        }
                        if (i>=lchildren.length)
                        {
                            lchildren.push(child.nodeName);
                        }
                    }
                });
            }

            // everything that's accepted as a child of LO is also accepted as a child of a chapter
            if (page_name == "learningObject") {
                allChildPages = lchildren.slice();
                allChildPages.splice($.inArray("chapter", allChildPages), 1);
            } else if (page_name == "chapter" && allChildPages.length > 0) {
                lchildren = allChildPages;
            }

            // some pages have changed the type of nested nodes that are used
            // ensure the old versions are still accepted so that pages can still be fully duplicated
            if ($.inArray("flexhotspot", lchildren) > -1 && $.inArray("hotspot", lchildren) === -1) {
                // pages that now use 'flexhotspot' should also allow 'hotspot'
                lchildren.push("hotspot");
            } else if ($.inArray("nestedColumnPage", lchildren) > -1 && $.inArray("nestedPage", lchildren) === -1) {
                // column page that now uses 'nestedColumnPage' should also allow 'nestedPage'
                lchildren.push("nestedPage");
            }

            return {
                icon: parent.toolbox.getIcon(page_name),
                valid_children: lchildren
            };
        };

        loLanguage = lo_data['treeroot'].attributes.language;

        // build Types structure for the types plugin
        var node_types = {};
        node_types["#"] = create_node_type(null, ["treeroot"]); // Make sure that only the LO can be at root level
        $.each(wizard_data, function (key, value) {
                node_types[key] = create_node_type(key, value.new_nodes);
        });

        var treeview = $('<div />').attr('id', 'treeview');
        $(".ui-layout-west .content").append(treeview);
        $("#treeview").jstree({
            "plugins": ( /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ) ? ["types"] : ["types", "dnd"],
            "core" : {
                "data" : tree_json,
                "check_callback" : true, // Need this to allow the copy_node function to work...
                "multiple" : false // Need to disable this just now as nodes could be on different levels
            },
            "types" : node_types
        })
        .on('ready.jstree', function (e, data) {
            data.instance.open_node(["treeroot"]);
            data.instance.select_node(["treeroot"]);
            setNodeBackgrounds();
        })
        .bind('select_node.jstree', function(event, data) {
            showNodeData(data.node.id);
        })
        .bind('move_node.jstree', function(event, data) {
            //console.log("move node");
        });
    },

    setNodeBackgrounds = function() {
        var tree = $.jstree.reference("#treeview");
        var node = tree.get_node("treeroot", false);
        var nodes = node.children;
        $.each(nodes, function (i, key){
            if ($("#"+key+"_deprecated.iconEnabled").length > 0)
            {
                $("#"+key).addClass("deprecatedNode");
				if ($("#"+key+"_deprecated.deprecatedLevel_low.iconEnabled").length > 0)
				{
					$("#"+key).addClass("deprecatedLevel_low");
				}
            }
            if ($("#"+key+"_hidden.iconEnabled").length > 0)
            {
                $("#"+key).addClass("hiddenNode");
            }
            if ($("#"+key+"_unmark.iconEnabled").length > 0)
            {
                $("#"+key).addClass("unmarkNode");
            }
        });
    },

    // Up button handler
    up_btn = function() {
        move_node('up');
    },

    // Down button handler
    down_btn = function() {
        move_node('down');
    },

    // Move the selected node up or down
    move_node = function(dir) {
        var tree = $.jstree.reference("#treeview"),
            copy_node,
            new_node,
            id,
            ids = tree.get_selected(),
            pos,
            new_pos,
            count;

        if(!ids.length) { return false; } // Something needs to be selected

        id = ids[0];

        if (id == "treeroot") return false; // Can't remove the root node

        current_node = tree.get_node(id, false);
        $current_node = $("#" + id).closest('li');

        // Calculate positions and total
        pos = $current_node.index();
        new_pos = pos + (dir == 'up' ? -1 : 2);
        count = $current_node.siblings().length + 1;

        // Exit if we are at the top or bottom
        if (new_pos < 0 ) return false;
        if (new_pos > count) return false;

        // Get the parent node
        parent_node_id = tree.get_parent(current_node);
        parent_node = tree.get_node(parent_node_id, false);

        // Do the move
        tree.move_node(current_node, parent_node, new_pos);

        return true;
    },


    generate_lo_key = function () {
        var key;

        function lo_key_exists(key) {
            for (var lo_key in lo_data) if (lo_key == key) return true;
            return false;
        }

        do {
            key = "ID_";
            for (var i=0; i<10; i++) key += String(parseInt(Math.random()*9));
        } while (lo_key_exists(key));
        return key;
    },


    do_bottom_buttons = function () {
        buttons = $('<div />').attr('id', 'bottom_buttons');
        $([
            {name:'', tooltip: language.btnMoveUp.$tooltip, icon:'fa-chevron-up', id:'up_button', click:up_btn},
            {name:'', tooltip: language.btnMoveDown.$tooltip, icon:'fa-chevron-down', id:'down_button', click:down_btn}
        ])
        .each(function(index, value) {
        var button = $('<button>')
            .attr('id', value.id)
            .attr('title', value.tooltip)
            .click(value.click)
            .addClass("xerte_button")
            .append($('<i>').addClass('fa').addClass(value.icon).addClass("xerte-icon").height(14));
        buttons.append(button);
        });

        $('.ui-layout-west .footer').append(buttons);

        // add a checkbox that expands / collapses all pages / nested items in the tree
        var expandTreeCheckbox = $('<input id="expand_tree" type="checkbox" title="' + language.chkExpandTree.$tooltip + '">');
        // Initialize checkbox state from defaultExpandTree
        expandTreeCheckbox.prop('checked', defaultExpandTree);
        
        var expandTreeLabel = $('<label id="expand_tree_label" for="expand_tree" class="enabled">' + language.chkExpandTree.$label + '</label>');
        $('<span id="tree_checks"></span>').append(expandTreeCheckbox).append(expandTreeLabel).prependTo(buttons);
        
        $('#expand_tree').on("change", function() {
            expandTree();
        });
    };

    my.setup = setup;
    my.build = build;
    my.generate_lo_key = generate_lo_key;
    my.getSelectedNodeKeys = getSelectedNodeKeys;
    my.showNodeData = showNodeData;
    my.setFixedToolbarMode = setFixedToolbarMode;
    my.setFixedToolbarExpandedDefault = setFixedToolbarExpandedDefault;
    my.addNode = addNode;
    my.getParent = getParent;
    my.refresh_workspaceMerge = refresh_workspaceMerge;
    my.build_json = build_json;
    my.savepreviewasync = savepreviewasync;

    return parent;

})(jQuery, EDITOR || {});
