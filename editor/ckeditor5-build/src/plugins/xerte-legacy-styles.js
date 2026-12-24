import { Plugin } from 'ckeditor5';
import '../xerte-legacy-styles.css';

const variants = [ 1, 2, 3, 4, 5, 6 ];
const mediaSizes = { 240: 426, 360: 640, 480: 854, 720: 1280, 1080: 1920 };

export const legacyStyles = [
	{ name: 'Italic Title', element: 'h2', classes: [], heading: 'heading1', styles: { 'font-style': 'italic' } },
	{ name: 'Subtitle', element: 'h3', classes: [], heading: 'heading2', styles: { color: '#aaa', 'font-style': 'italic' } },
	{
		name: 'Special Container', element: 'div', classes: [], block: 'htmlDivParagraph',
		styles: { padding: '5px 10px', background: '#eee', color: '#000', border: '1px solid #ccc' }
	},
	{ name: 'Block Panel', element: 'div', classes: [ 'panel', 'editorStyle' ], wrap: 'htmlDiv' },
	...variants.map( number => ( {
		name: 'Blockquote ' + number, element: 'blockquote', classes: [ 'bq' + number ], wrap: 'blockQuote', family: 'quotes'
	} ) ),
	...variants.map( number => ( {
		name: 'Speech Bubble ' + number, element: 'div', classes: [ 'speech-bubble' + number ], wrap: 'htmlDiv', family: 'bubbles'
	} ) ),
	{ name: 'Marker', element: 'span', classes: [ 'marker' ] },
	...[ [ 'Big', 'big' ], [ 'Small', 'small' ], [ 'Typewriter', 'tt' ], [ 'Computer Code', 'code' ],
		[ 'Keyboard Phrase', 'kbd' ], [ 'Sample Text', 'samp' ], [ 'Variable', 'var' ], [ 'Deleted Text', 'del' ],
		[ 'Inserted Text', 'ins' ], [ 'Cited Work', 'cite' ], [ 'Inline Quotation', 'q' ] ]
		.map( ( [ name, element ] ) => ( {
			name, element, classes: [], textStyle: true, nativeCommand: element === 'code' ? 'code' : undefined
		} ) ),
	...[ 'rtl', 'ltr' ].map( dir => ( {
		name: 'Language: ' + dir.toUpperCase(), element: 'span', classes: [], textStyle: true, attributes: { dir }
	} ) ),
	{ name: 'Styled Image (left)', element: 'img', classes: [ 'left' ], models: [ 'imageBlock', 'imageInline' ], family: 'imageAlign' },
	{ name: 'Styled Image (right)', element: 'img', classes: [ 'right' ], models: [ 'imageBlock', 'imageInline' ], family: 'imageAlign' },
	{
		name: 'Compact Table', element: 'table', classes: [], models: [ 'table' ],
		attributes: { cellpadding: '5', cellspacing: '0', border: '1', bordercolor: '#ccc' },
		styles: { 'border-collapse': 'collapse' }, family: 'tables'
	},
	{
		name: 'Borderless Table', element: 'table', classes: [], models: [ 'table' ],
		styles: { 'border-style': 'hidden', 'background-color': '#E6E6FA' }, family: 'tables'
	},
	{ name: 'Square Bulleted List', element: 'ul', classes: [], list: 'square', styles: { 'list-style-type': 'square' } },
	{ name: 'Clean Image', element: 'figure', classes: [ 'image-clean' ], models: [ 'imageBlock', 'imageInline' ] },
	{ name: 'Grayscale Image', element: 'figure', classes: [ 'image-grayscale' ], models: [ 'imageBlock', 'imageInline' ] },
	{ name: 'Featured Snippet', element: 'pre', classes: [ 'code-featured' ], models: [ 'codeBlock' ] },
	{ name: 'Featured Formula', element: 'span', classes: [ 'math-featured' ], models: [ 'xerteMathJax' ], preset: 'formulaStyle' },
	...Object.entries( mediaSizes ).map( ( [ height, width ] ) => ( {
		name: height + 'p', element: 'figure', classes: [ 'embed-' + height + 'p' ], models: [ 'media' ],
		preset: 'mediaStyle', existingOnly: true, dimensions: { mediaWidth: width + 'px', mediaHeight: height + 'px' }
	} ) )
];

const usesCustomCommand = style => style.block || style.wrap || style.heading || style.textStyle || style.models || style.list;
const normalizedValue = value => String( value ).toLowerCase().replace( /#([\da-f])([\da-f])([\da-f])(?![\da-f])/g, '#$1$1$2$2$3$3' );
const sameValue = ( left, right ) => normalizedValue( left ) === normalizedValue( right );
const tableStyles = { 'border-style': 'tableBorderStyle', 'background-color': 'tableBackgroundColor' };
const styleKeys = name => name === 'background' || name === 'background-color' ? [ name, name === 'background' ? 'background-color' : 'background' ] : [ name ];
const families = new Map();
for ( const style of legacyStyles ) {
	if ( !style.family ) continue;
	if ( !families.has( style.family ) ) families.set( style.family, [] );
	families.get( style.family ).push( style );
}

function matchesStyle( value, style ) {
	return value != null && style.classes.every( name => value.classes?.includes( name ) ) &&
		Object.entries( style.attributes || {} ).every( ( [ name, expected ] ) => sameValue( value.attributes?.[ name ], expected ) ) &&
		Object.entries( style.styles || {} ).every( ( [ name, expected ] ) =>
			sameValue( styleKeys( name ).map( key => value.styles?.[ key ] ).find( value => value !== undefined ), expected ) );
}

function updateHtmlStyle( html, style, target, apply, element = style.element ) {
	if ( style.classes.length ) {
		if ( apply ) html.addModelHtmlClass( element, style.classes, target );
		else html.removeModelHtmlClass( element, style.classes, target );
	}
	const current = apply ? null : target.getAttribute( html.getGhsAttributeNameForElement( element ) );
	const matchingKeys = ( values, expected ) => Object.keys( expected ).filter( key => sameValue( values?.[ key ], expected[ key ] ) );
	if ( style.attributes ) {
		if ( apply ) html.setModelHtmlAttributes( element, style.attributes, target );
		else if ( target.is( 'documentSelection' ) ) html.removeModelHtmlAttributes( element, Object.keys( style.attributes ), target );
		else html.removeModelHtmlAttributes( element, matchingKeys( current?.attributes, style.attributes ), target );
	}
	if ( style.styles ) {
		if ( apply ) html.setModelHtmlStyles( element, style.styles, target );
		else html.removeModelHtmlStyles( element, Object.entries( style.styles ).flatMap( ( [ name, expected ] ) =>
			styleKeys( name ).filter( key => sameValue( current?.styles?.[ key ], expected ) ) ), target );
	}
}

function relatedStyles( style ) {
	return families.get( style.family ) || [ style ];
}

function findWrapper( block, style ) {
	const attribute = style.wrap === 'blockQuote' ? 'htmlBlockquoteAttributes' : 'htmlDivAttributes';
	return block.getAncestors( { parentFirst: true } ).find( ancestor =>
		ancestor.name === style.wrap && ( style.wrap === 'blockQuote' ||
			relatedStyles( style ).some( variant => matchesStyle( ancestor.getAttribute( attribute ), variant ) ) )
	);
}

function canWrap( schema, block, wrapper ) {
	const context = block.getAncestors();
	return schema.checkChild( block.parent, wrapper ) && schema.checkChild( [ ...context, wrapper ], block );
}

function wrapBlocks( writer, html, style, targets, apply ) {
	const existing = new Set( targets.filter( target => target.name === style.wrap ) );
	for ( const wrapper of existing ) {
		if ( apply ) {
			for ( const variant of relatedStyles( style ) ) {
				if ( variant.name !== style.name ) updateHtmlStyle( html, variant, wrapper, false );
			}
			updateHtmlStyle( html, style, wrapper, true );
		} else if ( matchesStyle( wrapper.getAttribute( html.getGhsAttributeNameForElement( style.element ) ), style ) ) {
			updateHtmlStyle( html, style, wrapper, false );
			if ( style.wrap === 'htmlDiv' ) html.removeModelHtmlClass( 'div', 'style-wrap', wrapper );
			if ( !Array.from( wrapper.getAttributeKeys() ).length ) writer.unwrap( wrapper );
		}
	}
	if ( !apply ) return;

	const groups = [];
	for ( const block of targets ) {
		if ( existing.has( block ) ) continue;
		const group = groups.at( -1 );
		if ( group?.at( -1 ).nextSibling === block ) group.push( block );
		else groups.push( [ block ] );
	}
	for ( const group of groups ) {
		const wrapper = writer.createElement( style.wrap );
		writer.wrap( writer.createRange( writer.createPositionBefore( group[ 0 ] ), writer.createPositionAfter( group.at( -1 ) ) ), wrapper );
		updateHtmlStyle( html, style, wrapper, true );
		if ( style.wrap === 'htmlDiv' && style.classes.length ) html.addModelHtmlClass( 'div', 'style-wrap', wrapper );
	}
}

function renameHtmlBlock( editor, writer, html, block, name, element ) {
	const definition = editor.plugins.get( 'DataSchema' ).getDefinitionsForModel( block.name )
		.find( definition => definition.isBlock && typeof definition.view === 'string' );
	const previousElement = block.name === 'htmlDivParagraph' ? 'div' :
		definition?.view || editor.editing.mapper.toViewElement( block )?.name;
	const previousKey = previousElement && html.getGhsAttributeNameForElement( previousElement );
	const key = html.getGhsAttributeNameForElement( element );
	const attributes = previousKey && block.getAttribute( previousKey );
	// IDs, custom classes and CSS belong to the renamed block. Other attributes
	// (including a list item's attributes) remain on their existing model keys.
	if ( attributes && previousKey !== key ) writer.removeAttribute( previousKey, block );
	writer.rename( block, name );
	if ( attributes && previousKey !== key ) writer.setAttribute( key, attributes, block );
}

function styleBlocks( editor, writer, html, style, targets, apply ) {
	for ( const block of targets ) {
		const active = matchesStyle( block.getAttribute( 'htmlDivAttributes' ), style );
		if ( apply && active ) continue;
		// Preserve containers authored by the earlier CKEditor 5 integration.
		// Their child blocks must not disappear or be flattened on load/reapply.
		if ( block.name === 'htmlDiv' ) {
			if ( apply || active ) updateHtmlStyle( html, style, block, apply );
			if ( !apply && active && !Array.from( block.getAttributeKeys() ).length ) writer.unwrap( block );
		} else if ( apply ) {
			renameHtmlBlock( editor, writer, html, block, style.block, style.element );
			updateHtmlStyle( html, style, block, true );
		} else if ( active ) {
			updateHtmlStyle( html, style, block, false );
			renameHtmlBlock( editor, writer, html, block, 'paragraph', 'p' );
		}
	}
}

function applyTextTag( model, writer, key, apply ) {
	const selection = model.document.selection;
	if ( selection.isCollapsed ) {
		if ( apply ) writer.setSelectionAttribute( key, selection.getAttribute( key ) || {} );
		else writer.removeSelectionAttribute( key );
	} else {
		for ( const range of model.schema.getValidRanges( selection.getRanges(), key ) ) {
			if ( !apply ) {
				writer.removeAttribute( key, range );
				continue;
			}
			const missing = Array.from( range.getWalker( { shallow: true } ) )
				.filter( ( { item } ) => !item.hasAttribute( key ) )
				.map( step => writer.createRange( step.previousPosition, step.nextPosition ) );
			for ( const part of missing ) writer.setAttribute( key, {}, part );
		}
	}
}

function getStyleState( editor, html, style, blocks ) {
	const { model, commands } = editor;
	const { selection } = model.document;
	const key = html.getGhsAttributeNameForElement( style.element );
	if ( style.textStyle ) {
		if ( style.nativeCommand ) {
			const command = commands.get( style.nativeCommand );
			return { enabled: command?.isEnabled, active: !!command?.value };
		}
		let value = selection.getAttribute( key );
		if ( !selection.isCollapsed ) {
			for ( const item of selection.getFirstRange().getItems() ) {
				if ( !model.schema.checkAttribute( item, key ) ) continue;
				value = item.getAttribute( key );
				break;
			}
		}
		return { enabled: model.schema.checkAttributeInSelection( selection, key ), active: matchesStyle( value, style ) };
	}
	if ( style.list ) {
		const command = commands.get( 'listStyle' );
		return { enabled: command?.isEnabled, active: command?.value === style.list };
	}
	if ( style.heading ) {
		return {
			enabled: commands.get( 'heading' )?.isEnabled && model.schema.checkChild( blocks[ 0 ]?.parent || '$root', style.heading ),
			active: blocks[ 0 ]?.name === style.heading && matchesStyle( blocks[ 0 ].getAttribute( key ), style )
		};
	}

	let targets;
	if ( style.block ) {
		targets = blocks.map( block => block.getAncestors( { parentFirst: true } ).find( ancestor =>
			ancestor.name === 'htmlDiv' && matchesStyle( ancestor.getAttribute( 'htmlDivAttributes' ), style )
		) || ( !model.schema.isObject( block ) && model.schema.checkChild( block, '$text' ) &&
			model.schema.checkChild( block.parent, style.block ) ? block : null ) );
	} else if ( style.wrap ) {
		targets = blocks.map( block => findWrapper( block, style ) || ( canWrap( model.schema, block, style.wrap ) ? block : null ) );
	} else {
		const selected = selection.getSelectedElement();
		targets = [ selected, ...blocks, selection.getFirstPosition().parent ].filter( Boolean ).map( block =>
			block.getAncestors( { includeSelf: true, parentFirst: true } ).find( node => style.models.includes( node.name ) )
		);
	}
	targets = [ ...new Set( targets.filter( Boolean ) ) ];
	const target = targets[ 0 ];
	const targetKey = target?.name === 'imageInline' || style.element === 'img' ? 'htmlImgAttributes' : key;
	let value = target?.getAttribute( targetKey );
	if ( target?.name === 'table' ) {
		const nativeStyles = Object.fromEntries( Object.entries( tableStyles ).map( ( [ css, key ] ) => [ css, target.getAttribute( key ) ] ) );
		value = { ...value, styles: { ...nativeStyles, ...value?.styles } };
	}
	const legacyImageStyle = target?.name === 'imageBlock' && style.element === 'figure' &&
		matchesStyle( target.getAttribute( 'htmlImgAttributes' ), style );
	const active = style.preset ? target?.getAttribute( style.preset ) === style.classes[ 0 ] : matchesStyle( value, style ) || legacyImageStyle;
	return { enabled: !!target, active, targets };
}

function updateImageClasses( writer, target, style, apply ) {
	const key = 'htmlImgAttributes';
	const { classes, ...attributes } = target.getAttribute( key ) || {};
	const updated = new Set( classes );
	for ( const variant of apply ? relatedStyles( style ) : [ style ] ) {
		for ( const name of variant.classes ) updated.delete( name );
	}
	if ( apply ) for ( const name of style.classes ) updated.add( name );
	if ( updated.size ) attributes.classes = [ ...updated ];
	if ( Object.keys( attributes ).length ) writer.setAttribute( key, attributes, target );
	else writer.removeAttribute( key, target );
}

function updateObject( writer, html, style, target, apply ) {
	if ( style.preset ) {
		if ( !apply && target.getAttribute( style.preset ) !== style.classes[ 0 ] ) return;
		if ( apply ) writer.setAttribute( style.preset, style.classes[ 0 ], target );
		else writer.removeAttribute( style.preset, target );
		for ( const [ key, value ] of Object.entries( style.dimensions || {} ) ) {
			if ( apply ) writer.setAttribute( key, value, target );
			else if ( target.getAttribute( key ) === value ) writer.removeAttribute( key, target );
		}
		return;
	}

	const element = target.name === 'imageInline' ? 'img' : style.element;
	if ( element === 'img' ) {
		// The image integration stores attributes of the inner IMG separately from its figure.
		updateImageClasses( writer, target, style, apply );
		return;
	}
	if ( !apply && element === 'figure' && target.name === 'imageBlock' ) updateImageClasses( writer, target, style, false );
	for ( const variant of relatedStyles( style ) ) {
		const selected = variant.name === style.name;
		const add = apply && selected;
		if ( !selected && !apply ) continue;
		let htmlStyle = variant;
		if ( element === 'table' && variant.styles ) {
			const styles = { ...variant.styles };
			for ( const [ property, key ] of Object.entries( tableStyles ) ) {
				if ( !( property in styles ) ) continue;
				if ( add ) writer.setAttribute( key, styles[ property ], target );
				else if ( sameValue( target.getAttribute( key ), styles[ property ] ) ) writer.removeAttribute( key, target );
				delete styles[ property ];
			}
			htmlStyle = { ...variant, styles };
		}
		updateHtmlStyle( html, htmlStyle, target, add, element );
	}
}

export class XerteLegacyStyles extends Plugin {
	static get pluginName() { return 'XerteLegacyStyles'; }

	afterInit() {
		const { editor } = this;
		const { model } = editor;
		const heading = editor.commands.get( 'heading' );
		if ( heading && heading.modelElements.includes( 'div' ) ) {
			const refreshHeading = heading.refresh.bind( heading );
			heading.refresh = () => {
				refreshHeading();
				// GHS reads text-only DIVs as htmlDivParagraph so containers can
				// retain their own structure. Keep the existing format label active.
				const block = model.document.selection.getSelectedBlocks().next().value;
				if ( block?.name === 'htmlDivParagraph' ) heading.value = 'div';
			};
		}
		const html = editor.plugins.get( 'GeneralHtmlSupport' );
		// A panel is a single styled container, even when its text includes bold,
		// links or other inline formatting. The default GHS span priority splits
		// it around those elements, duplicating panel borders/padding and IDs.
		editor.conversion.for( 'downcast' ).attributeToElement( {
			model: html.getGhsAttributeNameForElement( 'span' ),
			view: ( value, { writer } ) => {
				const classes = value?.classes || [];
				if ( !classes.some( name => /^(?:panel|highlight)[1-6]$/.test( name ) ) &&
					![ 'panel', 'editorStyle', 'inline' ].every( name => classes.includes( name ) ) ) return null;
				// Keep links inside the box. Legacy outer links can move inside;
				// their linked text and destinations remain intact.
				const panel = writer.createAttributeElement( 'span', value.attributes, { priority: 4 } );
				writer.addClass( value.classes, panel );
				if ( value.styles ) writer.setStyle( value.styles, panel );
				return panel;
			},
			converterPriority: 'high'
		} );
		const command = editor.commands.get( 'style' );
		const custom = new Map( ( editor.config.get( 'style.definitions' ) || [] )
			.filter( usesCustomCommand ).map( style => [ style.name, style ] ) );
		if ( !command || !custom.size ) return;
		const special = Array.from( custom.values() ).find( style => style.block );
		const removeFormat = editor.commands.get( 'removeFormat' );
		if ( special && removeFormat ) {
			// CKEditor 4 clears inline formatting but leaves these block styles.
			// GHS's additive RemoveFormat handlers cannot exclude an attribute.
			// Filter the v49 iterator before it creates operations, preserving
			// both the block attributes and the undo history for a no-op clear.
			const attributes = removeFormat._getFormattingAttributes.bind( removeFormat );
			removeFormat._getFormattingAttributes = function*( item ) {
				const preserve = item.is( 'element' ) &&
					( item.name === special.block || item.name === 'div' ) &&
					matchesStyle( item.getAttribute( 'htmlDivAttributes' ), special );
				for ( const name of attributes( item ) ) {
					if ( !preserve || name !== 'htmlDivAttributes' ) yield name;
				}
			};
		}

		// The ordinary DIV heading option would split a styled container into text blocks.
		// Consume just the element name so GHS still preserves all of its attributes.
		editor.conversion.for( 'upcast' ).elementToElement( {
			view: 'div',
			model: ( element, { writer } ) => {
				const classes = Array.from( element.getClassNames() );
				if ( classes.some( name => name === 'style-wrap' || /^speech-bubble[1-6]$/.test( name ) ) ||
					( classes.includes( 'panel' ) && classes.includes( 'editorStyle' ) ) ) {
					return writer.createElement( 'htmlDiv' );
				}
				return null;
			},
			converterPriority: 'high'
		} );
		// Retain the semantic DEL tag instead of the basic-styles conversion to S.
		const dataFilter = editor.plugins.get( 'DataFilter' );
		editor.conversion.for( 'upcast' ).elementToAttribute( {
			view: 'del',
			model: { key: 'htmlDel', value: ( element, api ) => dataFilter.processViewAttributes( element, api ) || {} },
			converterPriority: 'high'
		} );

		const refresh = command.refresh.bind( command );
		command.refresh = () => {
			refresh();
			const firstBlock = model.document.selection.getSelectedBlocks().next().value;
			const blocks = firstBlock ? [ firstBlock ] : [];
			const enabled = command.enabledStyles.filter( name => !custom.has( name ) );
			const active = command.value.filter( name => !custom.has( name ) );
			for ( const style of custom.values() ) {
				const state = getStyleState( editor, html, style, blocks );
				if ( state.enabled ) enabled.push( style.name );
				if ( state.active ) active.push( style.name );
			}
			command.enabledStyles = enabled.sort();
			command.isEnabled = !!enabled.length;
			command.value = command.isEnabled ? active.sort() : [];
		};

		this.listenTo( command, 'execute', ( event, [ { styleName, forceValue } ] ) => {
			const style = custom.get( styleName );
			if ( !style ) return;
			event.stop();
			const { selection } = model.document;
			const state = getStyleState( editor, html, style, [ ...selection.getSelectedBlocks() ] );
			if ( !state.enabled ) return;
			const apply = forceValue ?? !state.active;
			model.change( writer => {
				if ( style.block ) {
					styleBlocks( editor, writer, html, style, state.targets, apply );
				} else if ( style.wrap ) {
					wrapBlocks( writer, html, style, state.targets, apply );
				} else if ( style.list ) {
					editor.execute( 'listStyle', { type: apply ? style.list : null } );
				} else if ( style.heading ) {
					if ( apply ) editor.execute( 'heading', { value: style.heading } );
					for ( const block of selection.getSelectedBlocks() ) {
						if ( block.name === style.heading ) updateHtmlStyle( html, style, block, apply );
					}
				} else if ( style.textStyle ) {
					if ( style.nativeCommand ) editor.execute( style.nativeCommand, { forceValue: apply } );
					// Inline and block panels share classes but belong to separate
					// elements. Remove the inline classes even inside an active block
					// panel; the stock command retains classes shared by active styles.
					else if ( style.name === 'Inline Panel' || style.attributes ) updateHtmlStyle( html, style, selection, apply );
					else applyTextTag( model, writer, html.getGhsAttributeNameForElement( style.element ), apply );
				} else {
					for ( const target of state.targets ) updateObject( writer, html, style, target, apply );
				}
			} );
		}, { priority: 'high' } );
	}
}
